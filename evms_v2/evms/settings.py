from os import getenv
from pathlib import Path

from dotenv import load_dotenv


PROJECT_PATH = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_PATH / '.env')

ASSETS_PATH = str(PROJECT_PATH / getenv('EVMS_ASSETS_PATH', 'evms_assets'))
TOU_PATH = f'{ASSETS_PATH}/schemas/tou_profile'
TRA_LOG_PATH = f'{ASSETS_PATH}/schemas/transaction_log'
MODBUS_STOP_DB = Path(ASSETS_PATH) / 'schemas' / 'modbus_settlement.sqlite3'
LOGIN_LOG_PATH = f'{ASSETS_PATH}/schemas/login_log'
LIVE_SET_PATH = f'{ASSETS_PATH}/schemas/live_settings'
SERVER_EVENTS_PATH = f'{ASSETS_PATH}/server_events'
SQL_BACKUP_PATH = f'{ASSETS_PATH}/sql_backup'
STATIC_PATH = f'{ASSETS_PATH}/static'
FRONT_BUILD = PROJECT_PATH.parent / 'front' / 'dist'
LINE_SERVICE = getenv('EVMS_LINE_SERVICE', '').lower() in {'1', 'true'}
SQL_BACKUP_ENABLED = getenv('EVMS_SQL_BACKUP_ENABLED', '').lower() in {'1', 'true'}
SQL_DUMP_EXECUTABLE = getenv('EVMS_SQL_DUMP_EXECUTABLE') or None
LINE_EVENT_BASE_URL = getenv('EVMS_LINE_EVENT_BASE_URL', '').rstrip('/')
LINE_CHANNEL_ACCESS_TOKEN = getenv('EVMS_LINE_CHANNEL_ACCESS_TOKEN', '')
JWT_SECRET = getenv('EVMS_JWT_SECRET', '')
CORS_ORIGINS = [origin.strip() for origin in getenv('EVMS_CORS_ORIGINS', '').split(',') if origin.strip()]
SQL_DB = {
    'host': getenv('EVMS_DB_HOST', '127.0.0.1'),
    'port': int(getenv('EVMS_DB_PORT', '3306')),
    'user': getenv('EVMS_DB_USER', 'evms'),
    'password': getenv('EVMS_DB_PASSWORD', ''),
    'db': getenv('EVMS_DB_NAME', 'EVMS'),
}


def prepare_runtime_directories():
    for directory in (TRA_LOG_PATH, LOGIN_LOG_PATH, TOU_PATH, LIVE_SET_PATH,
                      SERVER_EVENTS_PATH, SQL_BACKUP_PATH, STATIC_PATH):
        Path(directory).mkdir(parents=True, exist_ok=True)

API_PERMIT = {
    'get_user_list': 1,
    'get_user_detail': 1,
    'create_user': 1,
    'update_user': 1,
    'delete_user': 1,
    'balance_add': 1,

    'set_pricing_mode': 1,
    'get_charger_list': 1,
    'get_charger_detail': 1,
    'create_charger': 9,
    'update_charger': 9,
    'delete_charger': 9
}

DEFAULT_TOU = {
    "profile_name": "Default",
    "reference": "Default",
    "summer_date": {"start": 516, "end": 1015},
    "data": {
        "summer": {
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

SITE = getenv('EVMS_SITE', 'Test_Site')
