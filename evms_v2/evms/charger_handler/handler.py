from dataclasses import dataclass
from fastapi import WebSocket
from ..public import Link_MySQL,  LOGGER_STYLES, Tou_Toolbox
from ..public import formatted_to_struct, get_utc_timestamp, camel_to_snake, get_utc_formated, formatted_to_timestamp, get_utc_formatted_tomorrow
from ..settings import SQL_DB, TRA_LOG_PATH, DEFAULT_TOU, LINE_SERVICE
from typing import Any
from .tariff import get_tou_rate

from .manufactor.ZerovaTech import ZerovaTech_7kw
from .manufactor.TongYa import TongYa_7kw
from .manufactor.Phoenix import Phoenix_AC

import logging, coloredlogs, json, base64
from datetime import timedelta
if LINE_SERVICE == True:
    from .. line_bot import send_line_message

@dataclass
class Charger_Status:
    charger_no: int
    charger_id: str
    alias: str
    ip_addr: str
    last_update: int
    status: dict[str, str]
    error_code: dict[str, str]
    info: dict[str, str]
    transaction_info: dict

brand_sel = {
    'ZerovaTech': ZerovaTech_7kw,
    'TongYa': TongYa_7kw,
    'Phoenix': Phoenix_AC
}

SUPPORTED_ACTIONS = {
    'boot_notification', 'status_notification', 'heartbeat', 'authorize',
    'start_transaction', 'meter_values', 'stop_transaction',
}

my_sql = Link_MySQL(SQL_DB)
tou_tool = Tou_Toolbox()

logger = logging.getLogger('chargers')
coloredlogs.install(
    level="DEBUG",
    fmt=LOGGER_STYLES.FORMAT,
    field_styles=LOGGER_STYLES.FIELD_STYLES)

def get_b64_encoded(raw_str: str)-> str:
    return base64.b64encode(raw_str.encode()).decode()


class Ocpp_v16:
    def __init__(self, manufactor: str, charger_no: int, charger_id: str, alias:str, websocket: WebSocket, demand_control: bool = False):
        self._handled_msg: dict #整理過的訊息
        self._response_payload: dict # => [3, msg_id: str, payload: dict] 回應的訊息
        self._send_command: list # [] 送出的命令
        self._ocpp_function: str #ocpp訊息類型識別
        self._msg_handler = brand_sel[manufactor]()
        # self._msg_handler = ZerovaTech_7kw()
        self._waiting: dict = {}
        self._sended_json: dict = {}
        client_info:Any = websocket.client
        self.websocket = websocket
        self._tou_table: dict = {}
        self.current_transaction: dict = {}
        self._next_tranaction: int = 0
        self.demand_control:bool = demand_control
        self._rated_power:float = 0

        # 定義transaction info
        self._default_transaction_info = {
                'transaction_id': 0,
                'charged_energy': 0,
                'charge_fee': 0,
                'start_time': 0,
                'elpsed_time': 0,
                'meter_start': 0,
                'meter_value': 0,
                'charging_power': 0,
                'last_update': 0,
                'current_user': {
                    'account': None,
                    'name': None,
                    'line_uid': None,
                    'balance': 0,
                    'id_tag': None,
                    'pricing_rate': 1
                },
                # 'demand': {'rated': 0, 'limited': 0, 'request': 0, "queue": 999},
                'mode': 'power:tou'
        }

        self.charger_info = Charger_Status(
            charger_no = charger_no,
            charger_id = charger_id,
            alias = alias,
            ip_addr = client_info.host,
            last_update=get_utc_timestamp(),
            status= {'c1':'', 'c2':''},
            error_code = {'c1':'', 'c2':''},
            info = {'c1':'', 'c2':''},
            transaction_info = {
                'c1': dict(self._default_transaction_info),
                'c2': dict(self._default_transaction_info)
            }
        )

    def _get_transaction_id(self, connector_id: int):
        t_id = self._next_tranaction
        charger_no = self.charger_info.charger_no

        return (t_id*1000) + charger_no*10 + connector_id

    async def _get_basic_setting(self, recover = False):
        try:
            await my_sql.connect()
            sql = "SELECT `ChargedAmount` FROM LiveSettings WHERE `Name` LIKE 'Default';"
            sql_result = await my_sql.exec(sql)
            self._next_tranaction = sql_result[0]['ChargedAmount'] + 1
            if recover == False:
                sql = "UPDATE LiveSettings SET `ChargedAmount`=`ChargedAmount`+'1' WHERE `Name` LIKE 'Default';"
                await my_sql.exec(sql, commit = True)
            sql = "SET @tou_table_name := (SELECT `Tou` FROM LiveSettings WHERE `Name` LIKE 'Default');"
            await my_sql.exec(sql)
            sql = "SELECT * FROM Tou WHERE `ProfileName` LIKE @tou_table_name;"
            sql_result = await my_sql.exec(sql)
            await my_sql.disconnect()
            tou_table = tou_tool.from_sql_to_tou(sql_result[0])
            self._tou_table = tou_table
        except:
            self._tou_table = DEFAULT_TOU

    async def _get_tou(self, charger_time: str):
        current_time = formatted_to_struct(charger_time) + timedelta(hours=8)
        return get_tou_rate(self._tou_table, current_time)

    def _update_transaction_info(self, ocpp_function: str, tou_price: float):
        # Global
        current_time = get_utc_timestamp()
        meter_kwh: float = 0
        meter_kw: int = 0

        # 從訊息讀入
        if ocpp_function == 'meter_values':
            meter_kwh = self._handled_msg['meter_kwh']
            meter_kw = self._handled_msg['meter_kw']
        elif ocpp_function == 'stop_transaction':
            meter_kwh = self._handled_msg['meter_stop']
            meter_kw = 0

        transaction_id = self._handled_msg['transaction_id']
        connector_id = transaction_id % 10
        connector = f'c{connector_id}'

        # 從transaction info讀回
        meter_start = self.charger_info.transaction_info[connector]['meter_start']
        start_time = self.charger_info.transaction_info[connector]['start_time']
        last_meter_kwh = self.charger_info.transaction_info[connector]['meter_value']
        last_charge_fee = self.charger_info.transaction_info[connector]['charge_fee']
        pricing_rate = self.charger_info.transaction_info[connector]['current_user']['pricing_rate']
        mode: str = self.charger_info.transaction_info[connector]['mode']
        # 計算
        elpsed_time = current_time - start_time
        charged_energy = meter_kwh - meter_start
        # 計費
        # tou_price, tou_name = get_tou() #時間電價每度電
        period_energy = meter_kwh - last_meter_kwh
        period_fee = period_energy * tou_price * pricing_rate
        chargee_fee = last_charge_fee + period_fee
        if 'time' in mode:
            _, _, price = mode.partition(':')
            chargee_fee = (elpsed_time//60) * float(price)

        # 更新transaction info
        self.charger_info.transaction_info[connector]['charged_energy'] = charged_energy
        self.charger_info.transaction_info[connector]['charge_fee'] = chargee_fee
        self.charger_info.transaction_info[connector]['elpsed_time'] = elpsed_time
        self.charger_info.transaction_info[connector]['meter_value'] = meter_kwh
        self.charger_info.transaction_info[connector]['charging_power'] = meter_kw
        self.charger_info.transaction_info[connector]['last_update'] = current_time

    def _transaction_logging(self, transaction_id:int, charger_time: str, tou_price: float, tou_name: str, ocpp_function: str = ''):
        connector_id = transaction_id % 10
        connector = f'c{connector_id}'
        charger_id = self.charger_info.charger_id
        transaction_info = self.charger_info.transaction_info[connector]
        current_user = transaction_info['current_user']
        log_string: str = ''

        log = {
            'record_time': formatted_to_timestamp(charger_time),
            'charging_power': round(transaction_info['charging_power'], 4),
            'charged_energy': round(transaction_info['charged_energy'], 2),
            'charge_fee': round(transaction_info['charge_fee'],4),
            'meter_value': transaction_info['meter_value'],
            'elpsed_time': transaction_info['elpsed_time'],
            'tou_price': tou_price,
            'tou_name': tou_name,
            # 'demand': transaction_info['demand'],
            'last_update': get_utc_timestamp()
        }
        log_string = json.dumps(log, ensure_ascii=False) + '\n'

        if ocpp_function == 'start_transaction':
            log0 = {
                'transaction_id': transaction_id,
                'charger_id': charger_id,
                'connector_id': connector_id,
                'alias': self.charger_info.alias,
                'ip_addr': self.charger_info.ip_addr,
                'connector_id': connector_id,
                'current_user': current_user,
                'start_time': transaction_info['start_time'],
                'meter_start': transaction_info['meter_start'],
                'mode': transaction_info['mode']
            }
            log_string = json.dumps(log0, ensure_ascii=False) + '\n' + log_string


        file_name = f'{TRA_LOG_PATH}/{transaction_id}_{charger_id}.log'

        with open(file_name, mode = 'a', encoding = 'utf-8') as log_file:
            log_file.write(log_string)

    async def _server_crash_recover(self, transaction_id):
        await self._get_basic_setting(recover=True)
        transaction_id = self._handled_msg['transaction_id']
        connector = f'c{transaction_id%10}'
        charger_id = self.charger_info.charger_id
        file_name = f'{TRA_LOG_PATH}/{transaction_id}_{charger_id}.log'
        with open(file_name, mode = 'r', encoding= 'utf-8') as fr:
            recovery_data = [json.loads(line.rstrip('\n')) for line in fr.readlines()]
        first_data = recovery_data[0]
        last_data = recovery_data[-1]
        recovered_transaction_info = {
            'transaction_id': transaction_id,
            'charged_energy': last_data['charged_energy'],
            'charge_fee': last_data['charge_fee'],
            'start_time': first_data['start_time'],
            'elpsed_time': last_data['elpsed_time'],
            'meter_start': first_data['meter_start'],
            'meter_value': last_data['meter_value'],
            'charging_power': last_data['charging_power'],
            'last_update': last_data['last_update'],
            'current_user': first_data['current_user'],
            # 'demand': last_data['demand'],
            'mode': first_data['mode']
        }
        self.charger_info.transaction_info[connector] = recovered_transaction_info

    async def on_handler(self, ocpp_msg: list):
        ocpp_msgid = ocpp_msg[1]
        self._ocpp_function = camel_to_snake(ocpp_msg[2])
        if self._ocpp_function not in SUPPORTED_ACTIONS:
            response = [4, ocpp_msgid, 'NotImplemented', 'Unsupported OCPP action', {}]
            await self.websocket.send_json(response)
            return response

        self._handled_msg = getattr(self._msg_handler, self._ocpp_function)(recv_msg=ocpp_msg)
        await getattr(self, f'_on_{self._ocpp_function}')()
        response = [3, ocpp_msgid, self.response_payload]
        await self.websocket.send_json(response)

        return response

    async def _on_boot_notification(self): #->self.response_payload ###########完成#####################
        # self._handled_msg = {
        #     'charger_id': str,
        #     'model': str,
        #     'serial_number': str,
        #     'firmware_ver': str,
        #     'vendor': str
        # }
        boot_auth = 'Rejected'
        try:
            charger_id = self._handled_msg.get('charger_id')
            sql = my_sql.get_sql_of_query(target=['*'], table='Charger', like = {'ChargerId': charger_id})
            sql_result = await my_sql.link_and_exec(sql)
            if len(sql_result) > 0:
                boot_auth = 'Accepted'
                mode = sql_result[0]['Mode']
                self._rated_power = sql_result[0]['RatedPower']

                for connector in ['c1', 'c2']:
                    self.charger_info.transaction_info[connector]['mode'] = mode
                    # self.charger_info.transaction_info[connector]['demand'] = {
                    #     'rated': rated_power,
                    #     'limited': rated_power,
                    #     'request': rated_power,
                    #     "queue": 999
                    # }



        except Exception as ex:
            logging.warning(str(ex))

        self.response_payload = {'currentTime': get_utc_formated(), 'interval': 60, 'status': 'Accepted'}

    async def _on_status_notification(self): #->self.response_payload ###########完成#####################
        # self._handled_msg = {
        #     'connector_id': int,
        #     'error_code': str,
        #     'info': str,
        #     'status': str,
        #     'timestamp': str
        # }
        self.response_payload = {}

    async def _on_heartbeat(self): #->self.response_payload ###########完成#####################
        self.response_payload = {'currentTime': get_utc_formated()}

    async def _on_authorize(self): ###完成####
        # self._handled_msg = {
        #     'id_tag': str
        # }
        auth = 'Invalid'
        print(len(self._waiting))
        print(self._waiting)
        try:
            charger_id = self.charger_info.charger_id
            id_tag = self._handled_msg['id_tag']

            if len(self._waiting) == 0: #沒人在等待充電
                sql = my_sql.get_sql_of_query(target = ['Exclusive'], table = 'Charger', like = {'ChargerId': charger_id})
                sql_result = await my_sql.link_and_exec(sql)
                print(sql_result)
                exclusive = sql_result[0]['Exclusive']

                sql = my_sql.get_sql_of_query(target = ['Account', 'Balance', 'Deactive', 'LineUid', 'Name', 'PricingRate'], table = 'User', like = {'CardId': f'{id_tag}'})
                sql_result = await my_sql.link_and_exec(sql)
                if len(sql_result) >0: #有此張卡
                    balance = sql_result[0]['Balance']
                    deactive = sql_result[0]['Deactive']
                    account = sql_result[0]['Account']
                    if balance > 10 and deactive != 1:
                        if exclusive == None or exclusive == account:
                            auth = 'Accepted'
                            self._waiting = {
                                'account': account,
                                'name': sql_result[0]['Name'],
                                'line_uid': sql_result[0]['LineUid'],
                                'balance': balance,
                                'id_tag': id_tag,
                                'pricing_rate': sql_result[0]['PricingRate']
                            }
                        else:
                            auth = 'Blocked'
                    else:
                        auth = 'Expired'

        except Exception as ex:
            logging.warning(str(ex))

        self.response_payload = {"idTagInfo": {"status": auth}}

    async def _on_start_transaction(self):
        # self._handled_msg = {
        #     'connector_id': int,
        #     'id_tag': str,
        #     'meter_start': int,
        #     'timestamp': str
        # }
        sql = my_sql.get_sql_of_query(target = ['RatedPower', 'Mode'], table = 'Charger', like = {'ChargerId': self.charger_info.charger_id})
        sql_result = await my_sql.link_and_exec(sql)
        rated_power = sql_result[0]['RatedPower'] / 1000
        mode = sql_result[0]['Mode']

        # Global
        await self._get_basic_setting()
        current_time = get_utc_timestamp()
        connector = f"c{self._handled_msg.get('connector_id')}"
        transaction_id = self._get_transaction_id(self._handled_msg['connector_id'])
        meter_kwh = self._handled_msg['meter_start']
        transaction_info = {
            'transaction_id': transaction_id,
            'charged_energy': 0.0,
            'charge_fee': 0.0,
            'start_time': current_time,
            'elpsed_time': 0,
            'meter_start': meter_kwh,
            'meter_value': meter_kwh,
            'charging_power': 0.0,
            'last_update': current_time,
            'current_user': self._waiting,
            # 'demand': {'rated': rated_power, 'limited': rated_power, 'request': rated_power, "queue": 999},
            'mode': mode
        }
        self._waiting = {}
        self.charger_info.transaction_info[connector] = transaction_info
        self.response_payload = {"transactionId": transaction_id, "idTagInfo": {"status": 'Accepted'}}


    async def _on_meter_values(self): #####沒事情可做#####
        # self._handled_msg = {
        #     'connector_id': int,
        #     'transaction_id': int,
        #     'meter_kwh': int|float,
        #     'meter_kw': int|float,
        #     'meter_a': int|float,
        #     'meter_v': int|float,
        #     'timestamp': str
        # }

        # recovery from serverdown
        transaction_id = self._handled_msg['transaction_id']
        connector = f'c{self._handled_msg["connector_id"]}'
        try:
            if self.charger_info.transaction_info[connector]['transaction_id'] == 0:
                await self._server_crash_recover(transaction_id = transaction_id)
        except:
            logger.warning('Fail To Recovery Charging State. Stopping Transaction.')
            await self.websocket.send_json([2, 'fail-stop', 'RemoteStopTransaction', {"transactionId": transaction_id}])
        self.response_payload = {}

    async def _on_stop_transaction(self):
        # self._handled_msg = {
        #     'transaction_id': int,
        #     'meter_stop': int,
        #     'reason': str,
        #     'timestamp': str
        # }
        transaction_id = self._handled_msg['transaction_id']
        connector = f'c{transaction_id%10}'
        try:
            if self.charger_info.transaction_info[connector]['transaction_id'] == 0:
                await self._server_crash_recover(transaction_id = transaction_id)
        except:
            logger.warning('Fail To Recovery Charging State. Stopping Transaction.')
            await self.websocket.send_json([2, 'fail-stop', 'RemoteStopTransaction', {"transactionId": transaction_id}])

        self.response_payload = {"idTagInfo": {"status": 'Accepted'}}

    async def after_handler(self):
        await getattr(self, f'_after_{self._ocpp_function}')()

    async def _after_boot_notification(self):
        # self._handled_msg = {
        #     'charger_id': str,
        #     'model': str,
        #     'serial_number': str,
        #     'firmware_ver': str,
        #     'vendor': str
        # }
        default_tx_profile = {
            "connectorId": 1,
            "csChargingProfiles": {
                "chargingProfileId": 3,

                "stackLevel": 1,
                "chargingProfilePurpose": "TxDefaultProfile",
                "chargingProfileKind": "Absolute",
                "chargingSchedule": {
                    "chargingRateUnit": "W",
                    "chargingSchedulePeriod": [{"startPeriod": 0, "limit": 7000, "numberPhases": 1}]
                }
            }
        }
        set_default_charging_profile = [2, 'Set-Default-TxProfile', 'SetChargingProfile', default_tx_profile]
        await self.websocket.send_json(set_default_charging_profile)

    async def _after_status_notification(self):
        # self._handled_msg = {
        #     'connector_id': int,
        #     'error_code': str,
        #     'info': str,
        #     'status': str,
        #     'timestamp': str
        # }
        # 從charger info讀入
        connector_id = self._handled_msg['connector_id']

        # Drop掉connector_id=0的資訊
        if connector_id >0:
            connector = f"c{self._handled_msg.get('connector_id')}"
            # 結束充電後復歸
            last_status = self.charger_info.status[connector]
            idle_status = ['Available']
            if (self._handled_msg['status'] == 'Available') and (last_status not in idle_status):
                self.charger_info.transaction_info[connector] =   self._default_transaction_info
                self._waiting = {}

            # 更新狀態
            self.charger_info.status[connector] = self._handled_msg['status']
            self.charger_info.info[connector] = self._handled_msg['info']
            self.charger_info.error_code[connector] = self._handled_msg['error_code']
            self.charger_info.last_update = formatted_to_timestamp(self._handled_msg['timestamp'])

    async def _after_heartbeat(self): #####沒事情可做#####
        pass

    async def _after_authorize(self): #####沒事情可做#####
        # self._handled_msg = {
        #     'id_tag': str
        # }
        pass

    async def _after_start_transaction(self): #####沒事可做#####
        # self._handled_msg = {
        #     'connector_id': int,
        #     'id_tag': str,
        #     'meter_start': int,
        #     'timestamp': str
        # }
        ####LINE推要寫在這裡########
        #  self._waiting = {
        #                         'account': account,
        #                         'name': sql_result[0]['Name'],
        #                         'line_uid': sql_result[0]['LineUid'],
        #                         'balance': balance,
        #                         'id_tag': id_tag,
        #                         'pricing_rate': sql_result[0]['PricingRate']
        #                     }

        connector = f"c{self._handled_msg['connector_id']}"
        transaction_info = self.charger_info.transaction_info[connector]
        transaction_id = transaction_info['transaction_id']
        user_info = transaction_info['current_user']
        mode:str = transaction_info['mode']
        m_name, m_sep, m_price = mode.partition(':')
        if 'once' in mode:
            self.charger_info.transaction_info[connector]['charge_fee'] = int(m_price, base=10)

        self._transaction_logging(
            ocpp_function = 'start_transaction',
            transaction_id = transaction_id,
            charger_time = self._handled_msg['timestamp'],
            tou_price = 0,
            tou_name = 'N/A'
        )

        #Transaction SQL紀錄
        insert_data = {
            'TransactionId': transaction_id,
            'ChargerId': self.charger_info.charger_id,
            'ChargerAlias': self.charger_info.alias,
            'ConnectorId': self._handled_msg['connector_id'],
            'Account': user_info['account'],
            'CardId': user_info['id_tag'],
            'UserName': user_info['name'],
            'StartTime': transaction_info['start_time'],
            'Mode': mode
        }
        sql = my_sql.get_sql_of_insert(table = 'Transaction', data = insert_data)
        await my_sql.link_and_exec(sql, commit = True)

        # 新增充電狀態
        self.current_transaction[transaction_id] = {
            'charger_id': self.charger_info.charger_id,
            'rated': self._rated_power,
            'limit_req': self._rated_power,
            'limit_now': self._rated_power,
            "queue": 999
        }
        # if self.demand_control: #如果需要需量控制則先進入排隊後放行
        #     await self.set_power_limit(transaction_id = transaction_id, power_limit=0)

        if LINE_SERVICE == True:
            translate = {'once': '計次收費', 'power': '計量收費', 'time': '以分計費', 'tou': '時間電價'}
            fee_mode = translate[m_name]
            try:
                fee_price = translate[m_price]
            except:
                fee_price = m_price

            current_user = self.charger_info.transaction_info[connector]['current_user']
            try:
                if 'line_uid' in current_user:
                    if current_user['line_uid'] != None:
                        if len(current_user['line_uid'])>0:
                            line_uid = current_user['line_uid']
                            l_msg  = f'親愛的 {current_user["name"]} 您好:\n'
                            l_msg += f'您的餘額尚有 {round(current_user["balance"], 2)},\n'
                            l_msg += f'即將開始為您的車輛充電.\n'
                            l_msg += f'計費模式為 {fee_mode} : {fee_price}'
                            send_line_message(line_uid, l_msg)
            except:
                pass


    async def _after_meter_values(self):
        # self._handled_msg = {
        #     'connector_id': int,
        #     'transaction_id': int,
        #     'meter_kwh': int|float,
        #     'meter_kw': int|float,
        #     'meter_a': int|float,
        #     'meter_v': int|float,
        #     'timestamp': str
        # }
        transaction_id = self._handled_msg['transaction_id']
        connector = f"c{self._handled_msg['connector_id']}"
        mode: str = self.charger_info.transaction_info[connector]['mode']
        tou_name, tou_price = 'N/A', 0
        if 'once' in mode:
            tou_name, tou_price = 'N/A', 0
        elif 'power' in mode:
            _, _ , is_tou = mode.partition(':')

            try:
                fix_price = float(is_tou)
                tou_name, tou_price = 'fix', fix_price
            except:
                tou_name, tou_price = await self._get_tou(self._handled_msg['timestamp'])


        elif 'time' in mode:
            tou_name, tou_price = 'N/A', 0

        self._update_transaction_info('meter_values', tou_price)
        self._transaction_logging(
            transaction_id = self._handled_msg['transaction_id'],
            charger_time = self._handled_msg['timestamp'],
            tou_price = tou_price,
            tou_name = tou_name
        )

        # 需量控制
        if self.demand_control == True:
            limit_req = self.current_transaction[transaction_id]['limit_req']
            if limit_req != self.current_transaction[transaction_id]['limit_now']:
                msg = await self.set_power_limit(transaction_id=transaction_id, power_limit = limit_req)


    async def _after_stop_transaction(self):
        # self._handled_msg = {
        #     'transaction_id': int,
        #     'meter_stop': float,
        #     'reason': str,
        #     'timestamp': str
        # }
        connector_id = self._handled_msg['transaction_id'] % 10
        connector = f'c{connector_id}'
        mode: str = self.charger_info.transaction_info[connector]['mode']
        tou_name, tou_price = 'N/A', 0
        if 'once' in mode:
            tou_name, tou_price = 'N/A', 0
        elif 'power' in mode:
            _, _ , is_tou = mode.partition(':')
            try:
                fix_price = float(is_tou)
                tou_name, tou_price = 'fix', fix_price
            except:
                tou_name, tou_price = await self._get_tou(self._handled_msg['timestamp'])
        elif 'time' in mode:
            tou_name, tou_price = 'N/A', 0

        self._update_transaction_info('stop_transaction', tou_price)
        self._transaction_logging(
            transaction_id = self._handled_msg['transaction_id'],
            charger_time = self._handled_msg['timestamp'],
            tou_price = tou_price,
            tou_name = tou_name
        )
        # SQL紀錄
        transaction_info = self.charger_info.transaction_info[connector]
        transaction_id = self._handled_msg['transaction_id']
        charger_id = self.charger_info.charger_id
        update_data = {'StopTime': get_utc_timestamp(), 'TotalEnergy': transaction_info['charged_energy'], 'Fee': transaction_info['charge_fee']}
        sql = my_sql.get_sql_of_update(table = 'Transaction', data = update_data, like = {'TransactionId': transaction_id, 'ChargerId': charger_id})
        await my_sql.link_and_exec(sql, commit=True)

        #扣錢
        account = self.charger_info.transaction_info[connector]['current_user']['account']
        fee = self.charger_info.transaction_info[connector]['charge_fee']
        sql = my_sql.get_sql_of_fee_settle(price = fee, account = account)
        await my_sql.link_and_exec(sql, commit=True)

        if LINE_SERVICE == True:
            current_user = self.charger_info.transaction_info[connector]['current_user']
            charged_energy =  transaction_info['charged_energy']
            try:
                if 'line_uid' in current_user:
                    if current_user['line_uid'] != None:
                        if len(current_user['line_uid'])>0:
                            line_uid = current_user['line_uid']
                            l_msg  = f'親愛的 {current_user["name"]} 您好:\n'
                            l_msg += f'已經停止您的車輛充電.\n'
                            l_msg += f'此次充電度數為 {round(charged_energy, 4)} kwh,\n此次充電費用為 {round(fee, 2)}, \n'
                            l_msg += f'感謝您的使用'

                            send_line_message(line_uid, l_msg)
            except:
                pass

        # 移除充電狀態
        if transaction_id in self.current_transaction:
            self.current_transaction.pop(transaction_id)

    async def send_remote_start_transaction(self, account, connector_id):
        websocket = self.websocket
        msg = ''
        try:
            sql = my_sql.get_sql_of_query(target = ['*'], table = 'User', like = {'Account': account})
            sql_result = await my_sql.link_and_exec(sql)

            if len(sql_result)>0:
                id_tag = sql_result[0]['CardId']
                if self._msg_handler.should_keep_data_first == True: #決定是否在這裡塞入資料
                    self._waiting = {
                        'account': sql_result[0]['Account'],
                        'name': sql_result[0]['Name'],
                        'line_uid': sql_result[0]['LineUid'],
                        'balance': sql_result[0]['Balance'],
                        'id_tag': id_tag,
                        'pricing_rate': sql_result[0]['PricingRate']
                    }
                msg_id = get_b64_encoded(f'remoteStart-{get_utc_timestamp()}')
                msg = [2, msg_id, 'RemoteStartTransaction', {'idTag': id_tag, 'connectorId': connector_id}]
                await websocket.send_json(msg)
                self._sended_json = {msg_id: 'RemoteStartTransaction'}
                logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def send_remote_stop_transaction(self, connector_id):
        websocket = self.websocket
        msg = ''
        transaction_id = self.charger_info.transaction_info[f'c{connector_id}']['transaction_id']
        try:
            msg_id = get_b64_encoded(f'remoteStop-{get_utc_timestamp()}')
            msg = [2, msg_id, 'RemoteStopTransaction', {"transactionId": transaction_id}]
            await websocket.send_json(msg)
            self._sended_json = {msg_id: 'RemoteStopTransaction'}
            logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def set_power_limit(self, transaction_id: int, power_limit: float, unit: str = 'w', off_peak_charge: bool = False):
        connector_id = transaction_id%10
        msg = self._msg_handler.get_power_limit_payload(connector_id=connector_id, transaction_id=transaction_id, power_limit=power_limit, unit=unit, off_peak = False)
        # msg[1] = f'powerLimit-{get_utc_timestamp()}'
        try:
            self.current_transaction[transaction_id]['limit_req'] = power_limit
            await self.websocket.send_json(msg)
            self._sended_json = {msg[1] : 'SetChargingProfile'}
            self.current_transaction[transaction_id]['limit_now'] = power_limit
            logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def send_reset(self, set_type): #Hard, Soft
        msg: list = []
        try:
            msg_id = get_b64_encoded(f'setCharging-{get_utc_timestamp()}')
            msg = [2, msg_id, 'Reset', {"type": set_type}]
            await self.websocket.send_json(msg)
            self._sended_json = {msg_id : 'Reset'}
            logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def response_handler(self, recv: list):
        print(f'AWAIT SEND -> {self._sended_json},')
        # print(f'I got {recv} back')
        sended_function = recv[2]
        self._sended_json = {}

class Ocpp_v201:
    pass
