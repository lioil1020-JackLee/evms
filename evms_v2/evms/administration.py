from fastapi import APIRouter, Request, Response, status
from starlette.responses import FileResponse, JSONResponse

from pydantic import BaseModel
import json, os
from .modbus_reconciliation import router as modbus_reconciliation_router
from .modbus_settlement import stop_journal
from .public import Link_MySQL, get_utc_timestamp
from .settings import SQL_DB
from .security import authenticate_user, get_password_hash
from .settings import API_PERMIT, TRA_LOG_PATH, TOU_PATH
from .public import Tou_Toolbox
from .transactions import list_open_modbus_transactions

import json

crud = APIRouter()
crud.include_router(modbus_reconciliation_router)

my_sql = Link_MySQL(SQL_DB)
tou_tool = Tou_Toolbox()


def return_fail_message(item: dict|list = {}, reason: str= ''):
    return {'result': 'fail', 'item': item, 'reason': reason}
def return_ok_message(item: dict|list = {}, reason: str= ''):
    return {'result': 'ok', 'item': item, 'reason': reason}

########## User資料管理 ##########
@crud.get('/user')
async def get_user_list(request: Request, response: Response, q: str| None = None, like: str| None = None)-> list[dict]:
    api_permit = API_PERMIT['get_user_list']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    q_like: dict = {}
    if q != None and like != None:
        q_like[q] = f'%{like}%'

    try:
        target = ['UserId', 'Account', 'Name', 'Phone', 'CardId', 'Balance']
        sql = my_sql.get_sql_of_query(target= target, table = 'User', like = q_like)
        sql_result = await my_sql.link_and_exec(sql)
        part_of_result = sql_result[0:99] if len(sql_result)>100 else sql_result
        return part_of_result
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return []

@crud.get('/user/{account}')
async def get_user_detail(request: Request, response: Response, account: str)-> dict:
    api_permit = API_PERMIT['get_user_detail']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    try:
        target = ['*']
        sql = my_sql.get_sql_of_query(target= target, table = 'User', like = {'Account': account})
        sql_result = await my_sql.link_and_exec(sql)
        return sql_result[0]
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return {}

class User_Post_Format(BaseModel):
    Account: str
    CardId: str
    Balance: float
    Name: str

@crud.post('/user')
async def post_user(request: Request, item: User_Post_Format):
    api_permit = API_PERMIT['create_user']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    current_time = get_utc_timestamp()
    insert_data: dict = {}
    try:
        for i in item:
            insert_data.update({i[0]: i[1]})
        insert_data.update({'LastUpdate': current_time})

        await my_sql.connect()
        # 新增使用者
        sql = my_sql.get_sql_of_insert(table = 'User', data = insert_data)
        await my_sql.exec(sql, commit=True)
        # 紀錄操作
        audit_data = {'EventName': 'CREATE', 'AdminAC': api_user}
        audit_data.update(insert_data)
        sql = my_sql.get_sql_of_insert(table = 'AuditUser', data = audit_data)
        await my_sql.exec(sql, commit=True)

        api_result = return_ok_message(insert_data)
    except Exception as ex:
        api_result = return_fail_message(insert_data, str(ex))

    await my_sql.disconnect()
    return api_result

class User_Put_Format(BaseModel):
    Account: str
    Password: str | None
    CardId: str | None
    Balance: float | None
    Name: str | None
    LineUid: str | None
    Email: str | None
    Phone: str | None
    Address: str | None
    Note: str | None
    Deactive: int | None
    PricingRate: float | None

@crud.put('/user')
async def put_user(request: Request, item: User_Put_Format):
    api_permit = API_PERMIT['update_user']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    update_data: dict = {}
    try:
        for i in item:
            if i[1] != None:
                update_data.update({i[0]: i[1]})
        if len(update_data)>1:
            update_data.update({'LastUpdate': get_utc_timestamp()})
            await my_sql.connect()
            # 修改使用者資料
            sql = my_sql.get_sql_of_update(table = 'User', data = update_data, like = {'Account': item.Account})
            await my_sql.exec(sql, commit=True)
            # 操作紀錄
            audit_data = {'EventName': 'UPDATE', 'AdminAC': api_user}
            audit_data.update(update_data)
            sql = my_sql.get_sql_of_insert(table = 'AuditUser', data = audit_data)
            await my_sql.exec(sql, commit=True)

            api_result = return_ok_message(update_data)
        else:
            raise Exception('No Value Available in the item.')
    except Exception as ex:
        api_result = return_fail_message(update_data, str(ex))

    await my_sql.disconnect()
    return api_result

@crud.delete('/user/{account}')
async def delete_user(request: Request, account: str):
    api_permit = API_PERMIT['delete_user']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    api_result: dict = {}
    try:
        await my_sql.connect()
        # 獲取使用者資料
        sql = my_sql.get_sql_of_query(target = ['*'], table = 'User', like = {'Account': account})
        sql_result = await my_sql.exec(sql)
        copy_data = sql_result[0]

        balance = copy_data['Balance']
        if balance > 0:
            raise ValueError('使用者帳戶內尚有餘額')
        copy_data.pop('UserId')
        copy_data.pop('LastUpdate')
        audit_data = {'EventName': 'DELETE', 'AdminAC': api_user, 'LastUpdate': get_utc_timestamp()}
        audit_data.update(copy_data)

        # 刪除使用者
        sql = my_sql.get_sql_of_delete(table = 'User', like = {'Account': account})
        await my_sql.exec(sql, commit=True)
        # 紀錄操作
        sql = my_sql.get_sql_of_insert(table = 'AuditUser', data = audit_data)
        await my_sql.exec(sql, commit=True)

        api_result = return_ok_message()
    except Exception as ex:
        api_result = return_fail_message(item = {}, reason = str(ex))
    await my_sql.disconnect()
    return api_result

class Balance_Put_Form(BaseModel):
    Account: str
    Paid: int

@crud.put('/balance')
async def balance_add(request: Request, item: Balance_Put_Form):
    api_permit = API_PERMIT['balance_add']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    api_result: dict = {}
    account, paid = item.Account, item.Paid
    data = {'Account': account, 'Paid': paid}
    try:
        await my_sql.connect()
        # 儲值
        sql = my_sql.get_sql_of_charge_balance(paid, account)
        await my_sql.exec(sql, commit=True)
        # 查詢餘額
        sql = my_sql.get_sql_of_query(target = ['Account', 'CardId', 'Balance', 'LastUpdate'], table = 'User', like = {'Account': account})
        sql_result = await my_sql.exec(sql)
        # 儲值紀錄
        audit_data = {'EventName': 'PAYMENT', 'AdminAC': api_user, 'Paid': paid}
        audit_data.update(sql_result[0])
        sql = my_sql.get_sql_of_insert(table = 'AuditUser', data = audit_data)
        await my_sql.exec(sql, commit=True)
        api_result = api_result = return_ok_message(data)
    except Exception as ex:
        api_result = return_fail_message(item = data, reason = str(ex))

    await my_sql.disconnect()
    return api_result

########## 充電樁管理 ##########

@crud.get('/charger')
async def get_charger_list(request: Request, response: Response):
    api_permit = API_PERMIT['get_charger_list']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    try:
        target = ['ChargerId', 'IP', 'Alias', 'Connectors', 'Online', 'IsConnected']
        sql = my_sql.get_sql_of_query(target= target, table = 'Charger', like = {})
        sql_result = await my_sql.link_and_exec(sql)

        return sql_result
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return []

@crud.get('/charger/{charger_id}')
async def get_charger_detail(request: Request, response: Response, charger_id: str):
    api_permit = API_PERMIT['get_charger_detail']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    try:
        target = ['*']
        sql = my_sql.get_sql_of_query(target= target, table = 'Charger', like = {'ChargerId': charger_id})
        sql_result = await my_sql.link_and_exec(sql)
        return sql_result[0]
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return {}

class Charger_Post_Form(BaseModel):
    ChargerId: str
    Manufactor: str
    RatedPower: int

@crud.post('/charger')
async def post_charger(request: Request, response: Response, item: Charger_Post_Form):
    api_permit = API_PERMIT['create_charger']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    current_time = get_utc_timestamp()
    insert_data: dict = {}
    try:
        for i in item:
            insert_data.update({i[0]: i[1]})
        insert_data.update({'LastUpdate': current_time})
        if api_user_permit < api_permit:
            response.status_code = status.HTTP_403_FORBIDDEN
            raise ValueError(f'User: {api_user} Has no Permission.')
        # 新增充電樁
        insert_data['Mode'] = 'power:0'
        sql = my_sql.get_sql_of_insert(table = 'Charger', data = insert_data)
        await my_sql.link_and_exec(sql, commit=True)

        api_result = return_ok_message(insert_data)
    except Exception as ex:
        api_result = return_fail_message(insert_data, str(ex))

    return api_result

class Charger_Put_Format(BaseModel):
    ChargerId: str
    RatedPower: int | None
    Alias: str | None
    Exclusive: str | None
    Mode: str | None
    IsConnected: int = 0


@crud.put('/charger')
async def put_charger(request: Request, response: Response, item: Charger_Put_Format):
    api_permit = API_PERMIT['update_charger']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    current_time = get_utc_timestamp()

    update_data: dict = {}
    try:
        for i in item:
            if i[1] != None:
                update_data.update({i[0]: i[1]})
        if api_user_permit < api_permit:
            response.status_code = status.HTTP_403_FORBIDDEN
            raise ValueError(f'User: {api_user} Has no Permission.')
        if len(update_data)>1:
            update_data.update({'LastUpdate': current_time})
            # 修改資料
            sql = my_sql.get_sql_of_update(table = 'Charger', data = update_data, like = {'ChargerId': item.ChargerId})
            await my_sql.link_and_exec(sql, commit=True)
            api_result = return_ok_message(update_data)
        else:
            raise Exception('No Value Available in the item.')
    except Exception as ex:
        api_result = return_fail_message(update_data, str(ex))

    return api_result

@crud.delete('/charger/{charger_id}')
async def delete_charger(request: Request, response: Response, charger_id: str):
    api_permit = API_PERMIT['delete_charger']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]

    api_result: dict = {}
    try:
        if api_user_permit < api_permit:
            response.status_code = status.HTTP_403_FORBIDDEN
            raise ValueError(f'User: {api_user} Has no Permission.')
        # 刪除
        sql = my_sql.get_sql_of_delete(table = 'Charger', like = {'ChargerId': charger_id})
        await my_sql.link_and_exec(sql, commit=True)
        api_result = return_ok_message()
    except Exception as ex:
        api_result = return_fail_message(item = {}, reason = str(ex))

    return api_result

class Price_Mode_Format(BaseModel):
    ChargerId: str
    Mode: str

@crud.put('/setPricingMode')
async def set_pricing_mode(request: Request, response: Response, item: Price_Mode_Format):
    api_permit = API_PERMIT['set_pricing_mode']
    api_user = request.state.api_user[0]
    api_user_permit = request.state.api_user[1]
    update_data: dict = {'Mode': item.Mode, 'LastUpdate': get_utc_timestamp()}
    try:
        if api_user_permit < api_permit:
            response.status_code = status.HTTP_403_FORBIDDEN
            raise ValueError(f'User: {api_user} Has no Permission.')
        # 修改資料
        sql = my_sql.get_sql_of_update(table = 'Charger', data = update_data, like = {'ChargerId': item.ChargerId})
        await my_sql.link_and_exec(sql, commit=True)
        api_result = return_ok_message(update_data)
    except Exception as ex:
        api_result = return_fail_message(update_data, str(ex))

    return api_result

########## 管理者帳號 ##########
class Change_Pass_Format(BaseModel):
    OldPass: str
    NewPass: str

@crud.put('/admin')
async def change_password(request: Request, response: Response, item: Change_Pass_Format):
    old_pass = item.OldPass
    new_pass = item.NewPass
    api_user = request.state.api_user[0]

    try:
        user = authenticate_user(api_user, old_pass)
        if not user:
            response.status_code = status.HTTP_403_FORBIDDEN
            raise ValueError('Incorrect Password')
        else:
            hashed = get_password_hash(new_pass)
            sql = f"UPDATE `Admin` SET `hashed_password`='{hashed}' WHERE `username` LIKE '{api_user}';"
            await my_sql.link_and_exec(sql, commit=True)
            return return_ok_message()
    except Exception as ex:
        return return_fail_message({}, str(ex))

########## 顯示LOG ##########
@crud.get('/modbusReconciliation')
async def list_modbus_reconciliation():
    marks = stop_journal.reviews()
    if not marks:
        return []
    unresolved = {(item.charger_id, item.transaction_id) for item in await list_open_modbus_transactions()}
    return [{**row, 'status': 'manual_reconciliation'} for row in marks
            if (row['charger_id'], row['transaction_id']) in unresolved]


@crud.get('/transactionLog')
async def get_transaction_list(request: Request, response: Response):
    try:
        sql = my_sql.get_sql_of_query(target = ['*'], table = 'Transaction', like = {})
        sql_result = await my_sql.link_and_exec(sql)
        return sql_result
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return []

#檔案太大了 要改用下載的
# @crud.get('/transactionLog/{transaction_id_with_charger_id}')
# async def get_transaction_deatail(request: Request, response: Response, transaction_id_with_charger_id: str):
#     try:
#         file_name = f'{TRA_LOG_PATH}/{transaction_id_with_charger_id}.log'
#         with open(file_name, mode = 'r', encoding = 'utf-8') as log_file:
#             file_stream = log_file.readlines()
#         log: dict = {}
#         log['info'] = json.loads(file_stream[0].rstrip('\n'))
#         log['data'] = [json.loads(line.rstrip('\n')) for line in file_stream[1:]]
#         return log
#     except Exception as ex:
#         response.status_code = status.HTTP_404_NOT_FOUND
#         return {}
@crud.get('/transactionLog/{transaction_id_with_charger_id}')
async def get_transaction_detail(request: Request, response: Response, transaction_id_with_charger_id: str):
    try:
        # file_name = f'{transaction_id_with_charger_id}.log'
        full_path = f'{TRA_LOG_PATH}/{transaction_id_with_charger_id}.log'

        with open(full_path, mode = 'r', encoding = 'utf-8') as fr:
            temp = fr.readlines()
        log = [json.loads(i.rstrip('\n')) for i in temp]
        ret_data = {'info': log[0], 'data': log[1:]}
        return ret_data
    except:

        return {'info': {}, 'data': []}
    # return FileResponse(full_path, media_type='application/octet-stream',filename=file_name)
    # return FileResponse(full_path, media_type='application/text',filename=file_name)

@crud.get('/transactionLogFile/{transaction_id_with_charger_id}')
async def get_transaction_detail_file(request: Request, response: Response, transaction_id_with_charger_id: str):
    file_name = f'{transaction_id_with_charger_id}.log'
    full_path = f'{TRA_LOG_PATH}/{transaction_id_with_charger_id}.log'
    return FileResponse(full_path, media_type='application/octet-stream',filename=file_name)
    # return FileResponse(full_path, media_type='application/text',filename=file_name)


########## 時間電價 ##########
class Tou_Format(BaseModel):
    profile_name: str
    summer_date: dict
    data: dict

@crud.post('/tou')
async def post_tou(item: Tou_Format):
    data: dict = {}
    try:
        for element in item:
            data.update({element[0]: element[1]})
        # default = tou_tool.get_default_setting('default')
        insert_data = tou_tool.from_tou_to_sql(data)
        sql = my_sql.get_sql_of_insert(table = 'Tou', data = insert_data)
        await my_sql.link_and_exec(sql, commit=True)
        return return_ok_message(data)
    except Exception as ex:
        return return_fail_message(data, str(ex))


@crud.get('/tou')
async def get_tou_list(request: Request):
    sql = my_sql.get_sql_of_query(table = 'Tou', target = ['ProfileName'], like = {})
    sql_result = await my_sql.link_and_exec(sql)
    return [name['ProfileName'] for name in sql_result]

@crud.get('/tou/{profile}')
async def get_tou_detail(request: Request, response: Response, profile: str):
    try:
        sql = my_sql.get_sql_of_query(table = 'Tou', target = ['*'], like = {'ProfileName': profile})
        sql_result = await my_sql.link_and_exec(sql)
        if len(sql_result) > 0:
            data = sql_result[0]
            return tou_tool.from_sql_to_tou(data)
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return {}

@crud.put('/tou')
async def put_tou(item: Tou_Format):
    data: dict = {}
    profile_name = item.profile_name
    try:
        for element in item:
            data.update({element[0]: element[1]})
        # default = tou_tool.get_default_setting('default')
        update_data = tou_tool.from_tou_to_sql(data)
        sql = my_sql.get_sql_of_update(table = 'Tou', data = update_data, like = {'ProfileName': profile_name})
        await my_sql.link_and_exec(sql, commit=True)
        return return_ok_message(data)
    except Exception as ex:
        return return_fail_message(data, str(ex))

@crud.delete('/tou/{profile}')
async def delete_tou(request: Request, profile: str):
    try:
        sql = my_sql.get_sql_of_query(table = 'LiveSettings', target = ['Tou'], like = {})
        sql_result = await my_sql.link_and_exec(sql)
        current_tou = sql_result[0]['Tou']
        if profile != current_tou:
            sql = my_sql.get_sql_of_delete(table = 'Tou', like = {'ProfileName': profile})
            sql_result = await my_sql.link_and_exec(sql, commit=True)
            return return_ok_message()
        else:
            raise Exception('此設定檔正在使用中')
    except Exception as ex:
        return return_fail_message({}, str(ex))


class Touset_Format(BaseModel):
    Tou: str

@crud.get('/touSet')
async def get_tou_set(request: Request):
    sql = my_sql.get_sql_of_query(table = 'LiveSettings', target = ['Tou'], like = {})
    sql_result = await my_sql.link_and_exec(sql)

    return sql_result[0]

@crud.put('/touSet')
async def put_tou_set(item: Touset_Format):
    update_data = {'Tou': item.Tou}
    try:
        sql = my_sql.get_sql_of_query(table = 'Tou', target = ['ProfileName'], like = {'ProfileName': item.Tou})
        sql_result = await my_sql.link_and_exec(sql)
        if len(sql_result) == 0:
            raise Exception('無此設定檔')
        else:
            sql = my_sql.get_sql_of_update(table = 'LiveSettings', data = update_data, like = {'Name': 'Default'})
            await my_sql.link_and_exec(sql, commit = True)
        return return_ok_message(update_data)
    except Exception as ex:
        return return_fail_message(update_data, str(ex))




@crud.get('/floor')
async def get_floor(request: Request):
    sql = my_sql.get_sql_of_query(table = 'Floor', target = ['*'], like = {})
    try:
        sql_result = await my_sql.link_and_exec(sql)
        for i in sql_result:
            i['Svg'] = json.loads(i['Svg'])
            i.pop('Id')
        return sql_result
    except:
        return []

class SVG_Post(BaseModel):
    Name: str
    Svg: dict
    BgPicture: str

@crud.post('/floor')
async def post_floor(item: SVG_Post):
    insert_data = {'Name': item.Name, 'Svg': json.dumps(obj= item.Svg, ensure_ascii=False), 'BgPicture': item.BgPicture}
    try:
        sql = my_sql.get_sql_of_insert(table = 'Floor', data = insert_data)
        await my_sql.link_and_exec(sql, commit=True)
        return return_ok_message(item = insert_data)
    except Exception as ex:
        return return_fail_message(item = insert_data, reason = str(ex))

class SVG_Put(BaseModel):
    Data: list

@crud.put('/floor')
async def put_floor(item: SVG_Put):
    all_data = item.Data
    try:
        await my_sql.connect()
        for data in all_data:
            put_data = {'Svg': json.dumps(obj = data['Svg'], ensure_ascii=False), 'BgPicture': data['BgPicture']}
            sql = my_sql.get_sql_of_update(table = 'Floor', data = put_data, like = {'Name': data['Name']})
            await my_sql.exec(sql, commit=True)
        await my_sql.disconnect()

        return return_ok_message(item = all_data)
    except Exception as ex:
        return return_fail_message(item = all_data, reason = str(ex))

@crud.delete('/floor/{svg_name}')
async def del_floor(svg_name: str):
    sql = my_sql.get_sql_of_delete(table = 'Floor', like = {'Name': svg_name})
    try:
        await my_sql.link_and_exec(sql, commit=True)
        return return_ok_message(item = {})
    except Exception as ex:
        return return_fail_message(item = {}, reason = str(ex))





# @crud.get('/tou')
# async def get_tou_list(request: Request, response: Response):
#     try:
#         tou_list = [i.rstrip('.json') for i in os.listdir(f'{TOU_PATH}')]
#         tou_list.sort()
#         tou_list.remove('current')
#         return tou_list
#     except:
#         response.status_code = status.HTTP_404_NOT_FOUND
#         return []

# @crud.get('/tou/{profile}')
# async def get_tou_detail(request: Request, response: Response, profile: str):
#     try:
#         with open(f'{TOU_PATH}/{profile}.json', mode = 'r', encoding = 'utf-8') as fr:
#             data = json.load(fr)
#         return data
#     except:
#         response.status_code = status.HTTP_404_NOT_FOUND
#         return {}



# @crud.post('/tou')
# async def post_tou(item: Tou_Format):
#     data = {}
#     for element in item:
#         data.update({element[0]: element[1]})
#     try:
#         profile = data['profile_name']
#         tou_list = [i.rstrip('.json') for i in os.listdir(f'{TOU_PATH}')]
#         if profile in tou_list:
#             raise Exception('檔案已存在')
#         elif len(profile) == 0:
#             raise Exception('檔案名稱不可為空')
#         else:
#             with open(f'{TOU_PATH}/{profile}.json', mode = 'w', encoding = 'utf-8') as fw:
#                 json.dump(obj = data, fp = fw, ensure_ascii = False)
#         return return_ok_message(data)
#     except Exception as ex:
#         return return_fail_message(data, str(ex))

# @crud.put('/tou')
# async def put_tou(item: Tou_Format):
#     data = {}
#     for element in item:
#         data.update({element[0]: element[1]})
#     try:
#         profile = data['profile_name']
#         if profile == 'default':
#             raise Exception('default為唯讀')
#         else:
#             with open(f'{TOU_PATH}/{profile}.json', mode = 'w', encoding = 'utf-8') as fw:
#                 json.dump(obj = data, fp = fw, ensure_ascii = False)
#         return return_ok_message(data)
#     except Exception as ex:
#         return return_fail_message(data, str(ex))

# @crud.delete('/tou/{profile}')
# async def delete_tou(profile: str):
#     try:
#         if profile == 'current':
#             raise Exception('Current不可被刪除')

#         file = f'{TOU_PATH}/{profile}.json'
#         os.remove(file)
#         with open(f'{TOU_PATH}/current.json', mode = 'r', encoding = 'utf-8') as fr:
#             current_data = json.load(fr)

#         if current_data['reference'] == profile:
#             current_data['reference'] += '(已刪除)'
#             with open(f'{TOU_PATH}/current.json', mode = 'w', encoding = 'utf-8') as fw:
#                 json.dump(obj = current_data, fp = fw, ensure_ascii = False)

#         return return_ok_message({})
#     except Exception as ex:
#         return return_fail_message({}, str(ex))





########## 編輯紀錄 ##########
@crud.get('/auditLog')
async def get_audit_log(request: Request, response: Response, q: str| None = None, like: str|None = None):
    q_like: dict = {}
    try:
        if q != None and like != None:
            q0 = q.split('+')
            like0 = like.split('+')
            for i in range(len(q0)):
                q_like[q0[i]] = f'%{like0[i]}%'
        sql = my_sql.get_sql_of_query(target = ['*'], table = 'AuditUser', like = q_like)
        sql_result = await my_sql.link_and_exec(sql)
        return sql_result
    except:
        response.status_code = status.HTTP_404_NOT_FOUND
        return []

########## 站點設定 ##########
@crud.get('/general')
async def get_general_setting(request: Request):
    try:
        sql = my_sql.get_sql_of_query(table = 'LiveSettings', target = ['SiteMaxPower', 'ChargerMinPower'], like = {})
        sql_result = await my_sql.link_and_exec(sql)
        return sql_result[0]
    except:
        return {}

class GeneralSettingForm(BaseModel):
    SiteMaxPower: int | float
    ChargerMinPower: int | float

@crud.put('/general')
async def put_general_setting(item: GeneralSettingForm):
    data = {'SiteMaxPower': item.SiteMaxPower, 'ChargerMinPower': item.ChargerMinPower}
    try:
        sql = my_sql.get_sql_of_update(table = 'LiveSettings', data = data, like = {'Name': 'Default'})
        await my_sql.link_and_exec(sql, commit = True)
        return return_ok_message(data)
    except Exception as ex:
        return return_fail_message(item = data, reason = str(ex))
