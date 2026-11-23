import asyncio
import json
import logging
import os
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile

import aiofiles
from fastapi import Depends, FastAPI, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.staticfiles import StaticFiles
from fastapi_utilities import repeat_at

from . import administration, chargers, line_bot, no_ocpp, security
from .settings import (
    CORS_ORIGINS,
    FRONT_BUILD,
    JWT_SECRET,
    LINE_CHANNEL_ACCESS_TOKEN,
    LINE_SERVICE,
    LOGIN_LOG_PATH,
    SERVER_EVENTS_PATH,
    SQL_BACKUP_ENABLED,
    SQL_BACKUP_PATH,
    SQL_DB,
    STATIC_PATH,
    prepare_runtime_directories,
)


logger = logging.getLogger(__name__)
app = FastAPI(title='EVMS')
require_login = Depends(security.get_current_active_user)
static_directory = Path(STATIC_PATH).resolve()
max_image_bytes = 10 * 1024 * 1024

if CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=['*'],
        allow_headers=['*'],
    )

app.mount('/static', StaticFiles(directory=STATIC_PATH, check_dir=False), name='static')
app.mount('/front_assets', StaticFiles(directory=FRONT_BUILD, check_dir=False), name='front')


def _static_file(name: str | None) -> Path:
    if not name or name in {'.', '..'} or any(char in name for char in '/\\:\x00'):
        raise HTTPException(status_code=400, detail='Invalid file name')
    file_path = (static_directory / name).resolve()
    if file_path.parent != static_directory:
        raise HTTPException(status_code=400, detail='Invalid file name')
    return file_path


@app.post('/uploadStatic', dependencies=[require_login])
async def create_upload_file(file: UploadFile):
    file_path = _static_file(file.filename)
    signatures = {'.png': b'\x89PNG\r\n\x1a\n', '.jpg': b'\xff\xd8\xff', '.jpeg': b'\xff\xd8\xff'}
    signature = signatures.get(file_path.suffix.lower())
    if signature is None:
        raise HTTPException(status_code=415, detail='Only PNG and JPEG images are accepted')
    content = await file.read(max_image_bytes + 1)
    if len(content) > max_image_bytes:
        raise HTTPException(status_code=413, detail='Image exceeds 10 MiB')
    if not content.startswith(signature):
        raise HTTPException(status_code=415, detail='Image does not match its file extension')
    with NamedTemporaryFile(dir=static_directory, prefix='.', suffix='.tmp', delete=False) as upload:
        temporary_path = Path(upload.name)
    try:
        async with aiofiles.open(temporary_path, mode='wb') as destination:
            await destination.write(content)
        temporary_path.replace(file_path)
    finally:
        temporary_path.unlink(missing_ok=True)
    return 'ok'


@app.get('/downloadStatic/{file_name}')
async def get_file(file_name: str):
    file_path = _static_file(file_name)
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail='File not found')
    return FileResponse(file_path, media_type='application/octet-stream', filename=file_name)


async def frontend_page():
    index = FRONT_BUILD / 'index.html'
    if not index.is_file():
        return PlainTextResponse('Build the React app in front/ with npm ci and npm run build.', status_code=503)
    return FileResponse(index, media_type='text/html', headers={'Cache-Control': 'no-cache'})


for route in ('/', '/login', '/auth_expired', '/user', '/card', '/tou', '/accounting',
              '/history', '/modbus-reconciliation', '/account', '/account/change_password'):
    app.add_api_route(route, frontend_page, methods=['GET'], include_in_schema=False)


@app.post('/login', response_model=security.Token, tags=['Login'])
async def login_to_server(request: Request, form_data: OAuth2PasswordRequestForm = Depends()):
    user = await security.authenticate_user(form_data.username, form_data.password)
    local_time = datetime.now(timezone(timedelta(hours=8)))
    log_result = {
        'account': form_data.username,
        'from': request.client.host if request.client else None,
        'result': 'Success' if user else 'Fail',
        'localtime': local_time.isoformat(timespec='seconds'),
    }
    with (Path(LOGIN_LOG_PATH) / f'{local_time.year}.log').open('a', encoding='utf-8') as log_file:
        log_file.write(json.dumps(log_result, ensure_ascii=False) + '\n')

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Incorrect username or password',
            headers={'WWW-Authenticate': 'Bearer'},
        )
    access_token = security.create_access_token({'sub': user.username}, timedelta(minutes=30))
    return {'access_token': access_token, 'token_type': 'bearer'}


def _record_server_event(event: str):
    now = datetime.now()
    log_path = Path(SERVER_EVENTS_PATH) / f'{now:%Y%m%d}.log'
    with log_path.open('a', encoding='utf-8') as log:
        log.write(f'{now:%Y-%m-%d %H:%M:%S}: EVMS Server {event}\n')


@app.on_event('startup')
async def server_start_event():
    if not JWT_SECRET:
        raise RuntimeError('Set EVMS_JWT_SECRET in evms_v2/.env before starting EVMS.')
    if LINE_SERVICE and not LINE_CHANNEL_ACCESS_TOKEN:
        raise RuntimeError('Set EVMS_LINE_CHANNEL_ACCESS_TOKEN when EVMS_LINE_SERVICE is enabled.')
    prepare_runtime_directories()
    _record_server_event('Startup')


@app.on_event('shutdown')
async def server_shutdown_event():
    _record_server_event('Shutdown')


def _backup_database():
    now = datetime.now()
    directory = Path(SQL_BACKUP_PATH) / f'{now:%Y_%m}' / f'{now:%d}'
    directory.mkdir(parents=True, exist_ok=True)
    destination = directory / f'sql_{now:%Y%m%d_%H}.sql'
    command = ['mysqldump', '--host', SQL_DB['host'], '--port', str(SQL_DB['port']),
               '--user', SQL_DB['user'], '--single-transaction', '--no-tablespaces', '--', SQL_DB['db']]
    temp_path = None
    try:
        with NamedTemporaryFile(dir=directory, suffix='.tmp', delete=False) as backup:
            temp_path = Path(backup.name)
            subprocess.run(command, env={**os.environ, 'MYSQL_PWD': SQL_DB['password']},
                           stdout=backup, stderr=subprocess.DEVNULL, check=True, timeout=900)
        temp_path.replace(destination)
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


if SQL_BACKUP_ENABLED:
    @app.on_event('startup')
    @repeat_at(cron='0 * * * *')
    async def bg_task_backup_sql():
        try:
            await asyncio.to_thread(_backup_database)
        except (OSError, subprocess.SubprocessError):
            logger.exception('MySQL backup failed')


app.include_router(chargers.ocpp, prefix='/ocpp', tags=['OCPP'])
app.include_router(chargers.live_status, prefix='/liveStatus', tags=['Charger Live Status'])
app.include_router(administration.crud, prefix='/administration', tags=['Administration'], dependencies=[require_login])
app.include_router(no_ocpp.no_ocpp_charger, prefix='/noOcpp', tags=['No OCPP'])
app.include_router(line_bot.web_hooker, prefix='/lineBot', tags=['LINE'])
app.include_router(chargers.manual, prefix='/manual', tags=['Manual'], dependencies=[require_login])
