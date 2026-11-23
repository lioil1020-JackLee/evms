from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Request, Response, Depends
from fastapi_utilities import repeat_every
import logging, coloredlogs, asyncio
from dataclasses import asdict
from typing import Annotated

from .public import Link_MySQL, LOGGER_STYLES
from .settings import SQL_DB
from .charger_handler.handler import Ocpp_v16

import json
ocpp = APIRouter()
live_status = APIRouter()
my_sql = Link_MySQL(SQL_DB)
use_demand_control = True

class Site:
    max_power: float = 0
    min_power: float = 0
    active_chargers: dict[str, Ocpp_v16] = {}
    now_queue: dict = {}
    now_charging: dict = {}

logger = logging.getLogger('chargers')
coloredlogs.install(
    level="INFO",
    fmt=LOGGER_STYLES.FORMAT,
    field_styles=LOGGER_STYLES.FIELD_STYLES)

@ocpp.websocket("/{charger_id}")
async def websocket_ocpp_endpoint(charger_id: str, websocket: WebSocket):
    charger = None
    try:
        sql = my_sql.get_sql_of_query(target=['*'], table='Charger', like = {'ChargerId': charger_id})
        sql_result = await my_sql.link_and_exec(sql)
        # if len(sql_result) == 0:
        #     await websocket.close()
        #     raise WebSocketDisconnect
        alias = sql_result[0]['Alias']
        manufactor = sql_result[0]['Manufactor']
        charger_no = sql_result[0]['ChargerNo']
        await websocket.accept(subprotocol = 'ocpp1.6')
        sql = my_sql.get_sql_of_update(table='Charger', data = {'Online': 1},like = {'ChargerId': charger_id})
        await my_sql.link_and_exec(sql, commit=True)

        charger = Ocpp_v16(manufactor= manufactor, charger_no = charger_no, charger_id = charger_id, alias=alias, websocket = websocket, demand_control = use_demand_control)
        Site.active_chargers.update({charger_id: charger})
        while True:
            recv = await websocket.receive_json()
            # print(recv)
            # recv_txt = await websocket.receive_text()
            # print(recv_txt)
            # recv = json.loads(recv_txt)

            logger.info(f'From CP: {charger_id} >\t{recv}')
            if recv[0] == 2:
                response = await charger.on_handler(recv)
                logger.info(f'To   CP: {charger_id} >\t{response}')
                if response[0] == 3:
                    await charger.after_handler()

            if recv[0] == 3:
                await charger.response_handler(recv)

    except WebSocketDisconnect:
        if charger is not None and Site.active_chargers.get(charger_id) is charger:
            Site.active_chargers.pop(charger_id)
            try:
                sql = my_sql.get_sql_of_update(table='Charger', data = {'Online': 0},like = {'ChargerId': charger_id})
                await my_sql.link_and_exec(sql, commit=True)
            except Exception:
                logger.exception('Could not mark %s offline', charger_id)
    except Exception as ex:
        logger.warning(str(ex))

    # except Exception as ex:
    #     logger.info(f'Bad Command or Message: {ex}')

@ocpp.on_event("startup")
async def initial_loading():
    sql = my_sql.get_sql_of_query(table = 'LiveSettings', target = ['SiteMaxPower', 'ChargerMinPower'], like = {'Name':'Default'})
    sql_result = await my_sql.link_and_exec(sql)
    Site.max_power = sql_result[0]['SiteMaxPower']
    Site.min_power = sql_result[0]['ChargerMinPower']

@ocpp.on_event("startup")
@repeat_every(seconds = 5)
async def repeat_every_5sec():
    Site.now_charging = {}
    Site.now_queue = {}
    chargers_in_line = {}
    if len(Site.active_chargers)>0:
        for c_id in Site.active_chargers:
            temp = Site.active_chargers[c_id].current_transaction
            if len(temp)>0:
                chargers_in_line.update(temp)

    if len(chargers_in_line)>0:
        for transaction in chargers_in_line:
            temp = chargers_in_line[transaction]
            if temp['queue'] > 0:
                Site.now_queue.update({transaction: temp})
            elif temp['queue'] == 0:
                Site.now_charging.update({transaction: temp})

    # 等待放行
    if len(Site.now_queue)>0:
        queue_line = list(Site.now_queue.keys())
        queue_line.sort()
        first_que = min(queue_line)
        can_release = ((Site.max_power / (len(Site.now_charging) + 1)) >= Site.min_power) and use_demand_control
        if can_release: #放行條件
            # 裡面寫放行要做的事情
            this_charger_id = Site.now_queue[first_que]['charger_id']
            this_charger = Site.active_chargers[this_charger_id]
            off_peak_charge = False
            this_rated = Site.now_queue[first_que]['rated']
            await this_charger.set_power_limit(transaction_id = first_que, power_limit=this_rated, unit='w')
            Site.now_queue[first_que]['queue'] = 0
            Site.now_charging.update({first_que: Site.now_queue[first_que]})
            Site.now_queue.pop(first_que)
        # 排隊號碼
        for que, t_id in enumerate(queue_line):
            Site.now_queue[t_id]['queue'] = que + 1
            t_charger = Site.now_queue[t_id]['charger_id']
            Site.active_chargers[t_charger].current_transaction[t_id]['queue'] = Site.now_queue[t_id]['queue']

    # 降載均流計算
    if len(Site.now_charging) >0:
        max_req = 0
        for t_event in Site.now_charging:
            max_req += Site.now_charging[t_event]['rated']

        if max_req > Site.max_power:
            rest_power = Site.max_power
            wait_balance = [key for key in Site.now_charging]
            ctl_req = rest_power / len(Site.now_charging)

            while len(wait_balance) > 0:
                finished = 0
                for t_event in Site.now_charging:
                    if t_event not in wait_balance:
                        continue
                    else:
                        if Site.now_charging[t_event]['rated'] <= ctl_req:
                            rest_power -= Site.now_charging[t_event]['rated']
                            Site.now_charging[t_event]['limit_req'] = Site.now_charging[t_event]['rated']
                            wait_balance.remove(t_event)
                            finished += 1
                        else:
                            Site.now_charging[t_event]['limit_req'] = ctl_req
                ctl_req = rest_power / len(wait_balance)
                if finished == 0:
                    break

        else:
            for t_event in Site.now_charging:
                Site.now_charging[t_event]['limit_req'] = Site.now_charging[t_event]['rated']

        # 傳送回各個樁內部
        for t_event in Site.now_charging:
            t_charger = Site.now_charging[t_event]['charger_id']
            Site.active_chargers[t_charger].current_transaction[t_event]['limit_req'] = int(Site.now_charging[t_event]['limit_req'])









    # print('QUE:', Site.now_queue)
    # print('CHA:', Site.now_charging)



def get_charger_status()->list:
    return [asdict(Site.active_chargers[charger].charger_info) for charger in Site.active_chargers]

@live_status.get('/')
async def get_live_status_of_chargers(request: Request, response: Response):
    return get_charger_status()

@live_status.websocket('/{client_id}')
async def get_live_status_of_chargers_websocket(client_id: str, websocket: WebSocket):
    try:
        if len(client_id) >=0:
            await websocket.accept()
            while True:
                charger_status = get_charger_status()
                await websocket.send_text(json.dumps(obj = charger_status, ensure_ascii = False))
                await asyncio.sleep(5)
        else:
            await websocket.close()

    except WebSocketDisconnect:
        pass
    except Exception:
        pass


# 手動功能 測試方便用 ##########################################################################################################################
manual = APIRouter()
@manual.get('/RemoteStartTransaction/{charger_id}')
async def send_remote_start_transaction_manually(request: Request, charger_id: str, account: str, connector_id: int):
    try:
        charger = Site.active_chargers[charger_id]
        message = await charger.send_remote_start_transaction(account, connector_id)
        # logger.info(f'To   CP: {charger_id} >\t{message}')
        return 'sended sart'
    except Exception as ex:
        return str(ex)


@manual.get('/RemoteStopTransaction/{charger_id}')
async def send_remote_stop_transaction_manually(request: Request, charger_id: str, connector_id: int):
    try:
        charger = Site.active_chargers[charger_id]
        message = await charger.send_remote_stop_transaction(connector_id)
        # logger.info(f'To   CP: {charger_id} >\t{message}')
        return 'sended stop'
    except Exception as ex:
        return str(ex)

@manual.get('/Reset/{charger_id}')
async def send_reset_manually(request: Request, charger_id: str, reset_type: str):
    charger = Site.active_chargers[charger_id]
    message = await charger.send_reset(reset_type)
    # logger.info(f'To   CP: {charger_id} >\t{message}')
    return 'sended reset'

@manual.get('/powerlimit/{charger_id}')
async def send_power_limit(request: Request, charger_id, transaction_id:int, power_limit: float):
    charger = Site.active_chargers[charger_id]
    message = await charger.set_power_limit(transaction_id=transaction_id, power_limit=power_limit)
    # logger.info(f'To   CP: {charger_id} >\t{message}')
    return 'sended power limit'


# @manual.get('/SetChargingProfile/{charger_id}')
# async def send_set_charging_profile_manually(request: Request, charger_id: str, connector_id: int,power_limit: float):
#     charger = Site.active_chargers[charger_id]
#     message = await charger.send_set_charging_profile(connector_id = connector_id, charger_id= charger_id, power_limit= power_limit)
#     logger.info(f'To   CP: {charger_id} >\t{message}')
#     return 'sended setChargingProfile'
