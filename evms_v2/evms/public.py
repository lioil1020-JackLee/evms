from datetime import datetime, timedelta
from dataclasses import dataclass
import aiomysql, json

class LOGGER_STYLES:
    FIELD_STYLES = dict(
        asctime=dict(color='cyan'),
        hostname=dict(color='magenta'),
        levelname=dict(color='green'),
        filename=dict(color='magenta'),
        name=dict(color='magenta'),
        threadName=dict(color='green')
    )
    LEVEL_STYLES = dict(
        debug=dict(color='green'),
        info=dict(color='cyan'),
        warning=dict(color='yellow'),
        error=dict(color='red'),
        critical=dict(color='red')
    )
    FORMAT = "%(asctime)s: %(levelname)s %(name)s %(message)s"

def camel_to_snake(camel: str)-> str:
    return ''.join(('_'+i.lower() if i.isupper() else i) for i in camel).lstrip('_')

def snake_to_camel(snake: str)-> str:
    return ''.join(x if i==0 else (x.capitalize() or '_') for i, x in enumerate(snake.split('_')) )

def get_utc_timestamp()-> int:
    current_time = datetime.utcnow()
    return int(current_time.timestamp())

def get_utc_formated()-> str:
    current_time = datetime.utcnow()
    return current_time.strftime('%Y-%m-%dT%H:%M:%SZ')

def timestamp_to_formatted(timestamp: int)-> str:
    current_time = datetime.fromtimestamp(timestamp)
    return current_time.strftime('%Y-%m-%dT%H:%M:%SZ')

def formatted_to_timestamp(formatted_time: str, formatted = "%Y-%m-%dT%H:%M:%SZ")-> int:
    struct_time = datetime.strptime(formatted_time, formatted)
    return int(struct_time.timestamp())

def get_utc_formatted_tomorrow():
    tomorrow = datetime.utcnow() + timedelta(days = 1)
    return tomorrow.strftime('%Y-%m-%dT%H:%M:%SZ')

def formatted_to_struct(formatted_time: str):
    return datetime.strptime(formatted_time, "%Y-%m-%dT%H:%M:%SZ")

class Link_MySQL():
    def __init__(self, db_setting: dict):
        self.db_setting:dict = db_setting

    async def connect(self):
        self.conn = await aiomysql.connect(**self.db_setting)
        self.cur = await self.conn.cursor()

    def _condition_extrator(self, condition: dict, symbol: str = 'LIKE'):
        c_data = ''.join((f"(`{key}` {symbol} '{condition[key]}') AND ") for key in condition).rstrip(' AND ')
        return c_data

    def get_sql_of_query(self, target: list, table: str, like: dict):
        q_target = (''.join((tar if tar == "*" else f"`{tar}`,") for tar in target)).rstrip(',')
        sql = f"SELECT {q_target} FROM `{table}`"
        sql += f" WHERE {self._condition_extrator(like)};" if len(like)>0 else ';'
        return sql

    def get_sql_of_update(self, table: str, data: dict, like): # None->不改, 空字串->清除
        u_data = ""
        for key in data:
            if  data[key] == None:
                continue
            else:
                if type(data[key]) == str:
                    value = f"'{data[key]}'" if len(data[key]) > 0 else 'null'
                else:
                    value = f"'{data[key]}'"
                u_data += f"`{key}`={value},"
        u_data = u_data.rstrip(',')
        u_condition = self._condition_extrator(like, symbol = "=")
        return f"UPDATE `{table}` SET {u_data} WHERE {u_condition};"

    def get_sql_of_insert(self, table: str, data: dict):
        i_keys = ''
        i_values = ''
        for key in data:
            i_keys += f"`{key}`,"
            i_values += (f"'{data[key]}'" if data[key] != None else 'null') + ','
        i_keys = i_keys.rstrip(',')
        i_values = i_values.rstrip(',')
        return f"INSERT INTO `{table}` ({i_keys}) VALUES({i_values});"

    def get_sql_of_delete(self, table: str, like):
        d_condition = self._condition_extrator(like, symbol = "=")
        return f"DELETE FROM `{table}` WHERE {d_condition};"


    def get_sql_of_check_balance(self, account):
        return f"SELECT `Account`, `CardId`, `Balance` FROM `User` WHERE `Account` LIKE '{account}';"

    def get_sql_of_charge_balance(self, paid, account):
        return f"UPDATE `User` SET `Balance`=`Balance`+'{paid}',`LastUpdate`='{get_utc_timestamp()}' WHERE (`Account` = '{account}');"
        # return f"UPDATE `User` SET `Balance`=`Balance`+'{paid}',`LastUpdate`='{int(time.time())}' WHERE (`UserId` = '{userId}');"

    def get_sql_of_fee_settle(self, price, account):
        return f"UPDATE `User` SET `Balance`=`Balance`-'{price}',`LastUpdate`='{get_utc_timestamp()}' WHERE (`Account` = '{account}');"

    async def exec(self, sql: str, commit = False):
        await self.cur.execute(sql)
        response = await self.cur.fetchall()
        if commit == True:
            result = response
            await self.conn.commit()
        else:
            title = self.cur.description
            result = []
            for data in response:
                temp = {}
                for index, pack in enumerate(data):
                    temp[title[index][0]] = pack
                result.append(temp)
        return result

    async def disconnect(self):
        await self.cur.close()
        self.conn.close()


    async def link_and_exec(self, sql, commit=False, *, params=None):
        async with aiomysql.connect(**self.db_setting) as conn:
            async with conn.cursor() as cur:
                await cur.execute(sql, params)
                response = await cur.fetchall()
                if commit:
                    await conn.commit()
                    return response
                columns = [column[0] for column in cur.description or ()]
                return [dict(zip(columns, row)) for row in response]


class Tou_Toolbox:
    def __init__(self):
        pass

    def get_default_setting(self, profile_name):
        return {
            "profile_name": f"{profile_name}",
            "summer_date": {"start": 516, "end": 1015},
            "data": {"summer": {
                    "normal_day":[
                        {"start": 0, "end": 900, "name": "off_peak", "price": 1.58},
                        {"start": 900, "end": 1600, "name": "sub_peak", "price": 3.63},
                        {"start": 1600, "end": 2200, "name": "peak", "price": 5.8},
                        {"start": 2200, "end": 2400, "name": "sub_peak", "price": 3.63}
                    ],
                    "saturday":[
                        {"start": 0, "end": 900, "name": "off_peak", "price": 1.58},
                        {"start": 900, "end": 2400, "name": "sub_peak", "price": 1.78}
                    ],
                    "sunday":[
                        {"start": 0, "end": 2400, "name": "off_peak", "price": 1.58}
                    ]
                },
                "non_summer": {
                    "normal_day":[
                        {"start": 0, "end": 600, "name": "off_peak", "price": 1.45},
                        {"start": 600, "end": 1100, "name": "sub_peak", "price": 3.4},
                        {"start": 1100, "end": 1400, "name": "off_peak", "price": 1.45},
                        {"start": 1400, "end": 2400, "name": "sub_peak", "price": 3.4}
                    ],
                    "saturday":[
                        {"start": 0, "end": 600, "name": "off_peak", "price": 1.45},
                        {"start": 600, "end": 1100, "name": "sub_peak", "price": 1.65},
                        {"start": 1100, "end": 1400, "name": "off_peak", "price": 1.45},
                        {"start": 1400, "end": 2400, "name": "sub_peak", "price": 1.65}
                    ],
                    "sunday":[
                        {"start": 0, "end": 2400, "name": "off_peak", "price": 1.58}
                    ]
                }
            }
        }

    def from_tou_to_sql(self, tou: dict):
        return {
            'ProfileName': tou['profile_name'],
            'SummerDate': json.dumps(tou['summer_date'], ensure_ascii= False),
            'SummerNor': json.dumps(tou['data']['summer']['normal_day'], ensure_ascii= False),
            'SummerSat': json.dumps(tou['data']['summer']['saturday'], ensure_ascii= False),
            'SummerSun': json.dumps(tou['data']['summer']['sunday'], ensure_ascii= False),
            'NonsumNor': json.dumps(tou['data']['non_summer']['normal_day'], ensure_ascii= False),
            'NonsumSat': json.dumps(tou['data']['non_summer']['saturday'], ensure_ascii= False),
            'NonsumSun': json.dumps(tou['data']['non_summer']['sunday'], ensure_ascii= False),
            'LastUpdate': get_utc_timestamp()
        }

    def from_sql_to_tou(self, sql_data: dict):
        return {
            'profile_name': sql_data['ProfileName'],
            'summer_date': json.loads(sql_data['SummerDate']),
            'data': {
                "summer": {
                    "normal_day": json.loads(sql_data['SummerNor']),
                    "saturday": json.loads(sql_data['SummerSat']),
                    "sunday": json.loads(sql_data['SummerSun'])
                },
                "non_summer": {
                    "normal_day": json.loads(sql_data['NonsumNor']),
                    "saturday": json.loads(sql_data['NonsumSat']),
                    "sunday": json.loads(sql_data['NonsumSun'])
                }
            }
        }
