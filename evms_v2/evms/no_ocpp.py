from fastapi import FastAPI, Request, APIRouter
from fastapi_utilities import repeat_every
from pymodbus.client import AsyncModbusTcpClient
from pymodbus.framer import ModbusRtuFramer
from pymodbus.exceptions import ModbusIOException, ConnectionException
import math, asyncio, json, logging, coloredlogs
from .public import Link_MySQL, get_utc_timestamp, Tou_Toolbox, LOGGER_STYLES
from .settings import SQL_DB, TRA_LOG_PATH
from .charger_handler.tariff import get_tou_rate
from datetime import timedelta, datetime, timezone


# no_ocpp_charger = FastAPI()
no_ocpp_charger = APIRouter()
my_sql = Link_MySQL(SQL_DB)
tou_tool = Tou_Toolbox()

logger = logging.getLogger('noOCPP')
coloredlogs.install(
    level="INFO",
    fmt=LOGGER_STYLES.FORMAT,
    field_styles=LOGGER_STYLES.FIELD_STYLES)

class no_ocpp():
    def __init__(self, host: str, port: int, charger_id: str, rated_power: int, alias: str, charger_num: int, mode: str, dev_id: int):
        self.meter = {}
        self.card = '00000000'
        self.host = host
        self.port = port
        self.legal = False

        self.switch = False
        self.beep = 0
        self.user_info = {}
        self.t_info = {}
        self.t_start = {}
        self.charge_timer = 0

        self.charger_id = charger_id
        self.rated_power = rated_power
        self.alias = alias
        self.charger_num = charger_num

        self.mode = mode
        self.tou_table = {}

        self.low_power = 0
        self.client = AsyncModbusTcpClient(host=self.host, port=self.port, framer=ModbusRtuFramer)

    async def init_connect(self):
        await self.client.connect()

    def floor(self, num: float, dp: int):
        return math.floor(num*(10**dp))/(10**dp)
    def f1_format(self, dword: list, unit: float):
        return ((dword[1] and 0x00FF) * 65536 + dword[0]) * unit
    def f5_format(self, raw_data: int):
        return True if raw_data%2 == 1 else False

    def fill_digits(self, hex_str: str, digits: int):
        temp = hex_str
        while len(temp)<digits:
            temp = '0' + temp
        return temp

    def get_meter_value(self, raw_data: list):
        read_data = {}
        value_data = raw_data[16:]
        read_data['total_energy'] = self.floor(self.f1_format(value_data[0:2], unit=0.01), 2)
        read_data['voltage'] = self.floor(self.f1_format(value_data[2:4], unit=0.1), 1)
        read_data['current'] = self.floor(self.f1_format(value_data[4:6], unit=0.001), 3)
        read_data['power'] = self.floor(self.f1_format(value_data[6:8], unit=0.001), 3)
        read_data['switch'] = self.f5_format(raw_data[3])
        return read_data

    def get_card_value(self, raw_data: list):
        lo = hex(raw_data[0])[2:].upper()
        hi = hex(raw_data[1])[2:].upper()
        return self.fill_digits(hi, 4) + self.fill_digits(lo, 4)

    async def device_com(self):
        try:
            # async with AsyncModbusTcpClient(host=self.host, port=self.port, framer=ModbusRtuFramer) as client:
            # self.client = AsyncModbusTcpClient(host=self.host, port=self.port, framer=ModbusRtuFramer)
            if self.client.is_closing:
                await self.client.connect()

            meter_raw = await self.client.read_holding_registers(address=0, count=24, slave=1)
            self.meter = self.get_meter_value(meter_raw.registers)
            if self.beep > 0:
                await self.client.write_register(address=4, value=self.beep, slave=2)
                self.beep = 0
            if self.meter['switch'] != self.switch:
                await self.client.write_coil(address=2, value = self.switch, slave = 1)
                self.meter['switch'] = self.switch
            logger.debug(f'{self.charger_id} Meter: {self.meter}')

            card_raw = await self.client.read_holding_registers(address=0, count=2, slave=2)
            self.card = self.get_card_value(card_raw.registers)
            logger.debug(f'{self.charger_id} Card: {self.card}')

            # self.client.close()

        except ModbusIOException as ex:
            if not self.client.is_closing:
                self.client.close()
            logger.error(f'{self.charger_id}: {str(ex)}')
        except ConnectionException as ex:
            if not self.client.is_closing:
                self.client.close()
            logger.error(f'{self.charger_id}: {str(ex)}')

    async def start_transaction(self, user):
        logger.info(f'{self.charger_id} Start By {user}')
        self.user_info = user
        self.switch = True
        t_id = 0

        # SQL
        try:
            await my_sql.connect()

            sql = my_sql.get_sql_of_query(table = 'LiveSettings', target = ['ChargedAmount'], like = {'Name': 'Default'})
            sql_result = await my_sql.exec(sql)
            t_id = sql_result[0]['ChargedAmount'] * 1000 + self.charger_num
            sql = "UPDATE LiveSettings SET `ChargedAmount`=`ChargedAmount`+'1' WHERE `Name` LIKE 'Default';"
            await my_sql.exec(sql, commit = True)

            new_data = {
                'TransactionId': t_id,
                'ChargerId': self.charger_id,
                'ChargerAlias': self.alias,
                'ConnectorId': 0,
                'Account': self.user_info['Account'],
                'CardId': self.user_info['CardId'],
                'UserName': self.user_info['Name'],
                'StartTime': get_utc_timestamp(),
                'Mode': self.mode
            }
            sql = my_sql.get_sql_of_insert(table = 'Transaction', data = new_data)
            await my_sql.exec(sql, commit = True)

            if 'tou' in self.mode:
                sql = "SET @tou_table_name := (SELECT `Tou` FROM LiveSettings WHERE `Name` LIKE 'Default');"
                await my_sql.exec(sql)
                sql = "SELECT * FROM Tou WHERE `ProfileName` LIKE @tou_table_name;"
                sql_result = await my_sql.exec(sql)
                await my_sql.disconnect()
                tou_table = tou_tool.from_sql_to_tou(sql_result[0])
                self.tou_table = tou_table
            await my_sql.disconnect()
        except Exception as ex:
            logger.error(f'{self.charger_id}: {str(ex)}')

        self.t_start = {
            "transaction_id": t_id,
            "charger_id": self.charger_id,
            "connector_id": 0,
            "alias": self.alias,
            "ip_addr": self.host,
            "current_user": {
                "account": self.user_info['Account'],
                "name": self.user_info['Name'],
                "line_uid": self.user_info['LineUid'],
                "balance": self.user_info['Balance'],
                "id_tag": self.user_info['CardId'],
                "pricing_rate": self.user_info['PricingRate']
            },
            "start_time": get_utc_timestamp(),
            "meter_start": self.meter['total_energy'],
            "mode": self.mode
        }
        mode, _, price = self.t_start['mode'].partition(':')
        if mode == 'once':
            fee = float(price) * self.user_info['PricingRate']
        else:
            fee = 0

        self.t_info = {
            "record_time": get_utc_timestamp(),
            "charging_power": 0.0,
            "charged_energy": 0.0,
            "charge_fee": fee,
            "meter_value": self.meter['total_energy'],
            "elpsed_time": 0,
            "tou_price": 0,
            "tou_name": "N/A",
            "last_update": get_utc_timestamp()
        }

        file_name = f'{TRA_LOG_PATH}/{t_id}_{self.charger_id}.log'
        with open(file_name, mode = 'a', encoding = 'utf-8') as fw:
            fw.write(json.dumps(obj=self.t_start, ensure_ascii=False)+'\n')
            fw.write(json.dumps(obj=self.t_info, ensure_ascii=False)+'\n')

    def get_tou(self):
        return get_tou_rate(self.tou_table, datetime.now(timezone(timedelta(hours=8))))

    def log_t_info(self):
        last_meter = self.t_info['meter_value']
        charged_energy = self.meter['total_energy'] - last_meter
        elpsed_time = get_utc_timestamp() - self.t_start['start_time']
        mode, _, price = self.t_start['mode'].partition(':')
        tou_price = 0
        tou_name = 'N/A'
        charge_fee = 0
        pricing_rate = self.user_info['PricingRate']

        if mode == 'once':
            charge_fee = self.t_info['charge_fee']
        elif mode == 'time':
            fee_rate = float(price)
            charge_fee = (elpsed_time / 60) * fee_rate * pricing_rate
        elif mode == 'power':
            if price == 'tou':
                tou_name, tou_price = self.get_tou()
                fee_rate = tou_price
                charge_fee = charged_energy * fee_rate * pricing_rate
            else:
                fee_rate = float(price)
                charge_fee = charged_energy * fee_rate  * pricing_rate

        self.t_info = {
            "record_time": get_utc_timestamp(),
            "charging_power": self.meter['power'],
            "charged_energy": charged_energy,
            "charge_fee": charge_fee,
            "meter_value": self.meter['total_energy'],
            "elpsed_time": elpsed_time,
            "tou_price": tou_price,
            "tou_name": tou_name,
            "last_update": get_utc_timestamp()
        }
        t_id = self.t_start['transaction_id']
        file_name = f'{TRA_LOG_PATH}/{t_id}_{self.charger_id}.log'
        with open(file_name, mode = 'a', encoding = 'utf-8') as fw:
            fw.write(json.dumps(self.t_info)+'\n')

        return charged_energy

    async def stop_transaction(self):
        logger.info(f'{self.charger_id} Stop Transaction.')
        self.switch = False
        self.log_t_info()

        # SQL
        update_data = {
            'TotalEnergy': self.t_info['charged_energy'],
            'Fee': self.t_info['charge_fee'],
            'StopTime': get_utc_timestamp()
        }
        t_id = self.t_start['transaction_id']
        sql = my_sql.get_sql_of_update(table = 'Transaction', data = update_data, like = {'TransactionId': t_id})
        await my_sql.link_and_exec(sql, commit=True)

        # 扣錢
        account = self.user_info['Account']
        fee = self.t_info['charge_fee']
        sql = my_sql.get_sql_of_fee_settle(price = fee, account = account)
        await my_sql.link_and_exec(sql, commit=True)

        # 清除
        self.user_info = {}
        self.t_info = {}
        self.t_start = {}
        self.charge_timer = 0
        await asyncio.sleep(0.1)

    async def during_transaction(self):
        self.charge_timer += 1
        if self.charge_timer >= 7:
            charged_energy = self.log_t_info()
            logger.info(f'{self.charger_id} Meter: {self.meter}')
            if charged_energy <= 0.1:
                self.low_power += 1
                logger.info(f'{self.charger_id} Low Power Output Detected.({self.low_power}/3)')
            if self.low_power >=3:
                logger.info(f'{self.charger_id}                      Looks Like No EV is Charging. Transaction Will Stop Automatically.')
                await self.stop_transaction()
                self.low_power = 0
            self.charge_timer = 0

        await asyncio.sleep(0.1)

    async def control_loop(self):
        if self.card != '00000000' and self.meter['switch'] == False:
            sql = my_sql.get_sql_of_query(target = ['Account', 'Balance', 'Deactive', 'LineUid', 'Name', 'PricingRate', 'CardId'], table = 'User', like = {'CardId': f'{self.card}'})
            sql_result = await my_sql.link_and_exec(sql)
            if len(sql_result) > 0:
                self.beep = 1
                await self.start_transaction(sql_result[0])
            else:
                self.beep = 2
        elif self.card != '00000000' and self.meter['switch'] == True:
            if self.card == self.user_info['CardId']:
                self.beep = 1
                await self.stop_transaction()
            else:
                self.beep = 2
        if self.meter['switch'] == True:
            await self.during_transaction()

@no_ocpp_charger.get('/')
async def root(request: Request):
    return 'hello world'


class devices:
    device: list = []
    runner = [False, False, False, False, False]

@no_ocpp_charger.on_event('startup')
async def init_the_chargers():
    sql = my_sql.get_sql_of_query(table = 'Charger', target = ['ChargerId', 'RatedPower', 'Alias', 'ChargerNo', 'Mode', 'IP'], like = {'ChargerId': '%NoOCPP%'})
    sql_result = await my_sql.link_and_exec(sql)
    if len(sql_result) >0:
        for n, i in enumerate(sql_result):
            devices.device.append(no_ocpp(
                host = i['IP'],
                port = 502,
                charger_id = i['ChargerId'],
                rated_power = i['RatedPower'],
                alias = i['Alias'],
                charger_num = 9*100 + i['ChargerNo'],
                mode = i['Mode'],
                dev_id = n
            ))
            devices.runner[n] = True
            await devices.device[n].init_connect()
            logger.info(f'{i["ChargerId"]}({i["Alias"]}) initialize finished. Start Running in {i["Mode"]} mode.')


@no_ocpp_charger.on_event('startup')
@repeat_every(seconds=1, wait_first=True, raise_exceptions=True)
async def device1_control():
    if devices.runner[0] == True:
        local_device = devices.device[0]
        await local_device.device_com()
        await local_device.control_loop()
    else:
        pass


@no_ocpp_charger.on_event('startup')
@repeat_every(seconds=1, wait_first=True, raise_exceptions=True)
async def wait_in_line():
    pass
