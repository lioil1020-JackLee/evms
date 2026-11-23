from functools import lru_cache

import aiohttp
from fastapi import APIRouter
from linebot import LineBotApi
from linebot.models import TextSendMessage

from .settings import LINE_CHANNEL_ACCESS_TOKEN, LINE_EVENT_BASE_URL, SITE


web_hooker = APIRouter()


@lru_cache(maxsize=1)
def _line_client():
    return LineBotApi(LINE_CHANNEL_ACCESS_TOKEN)


def send_line_message(line_uid, msg):
    if LINE_CHANNEL_ACCESS_TOKEN:
        try:
            _line_client().push_message(line_uid, TextSendMessage(text=msg))
        except Exception:
            # A notification failure must not interrupt charging or settlement.
            pass


@web_hooker.get('/event')
async def get_line_event(start: int | None = None, end: int | None = None):
    if not LINE_EVENT_BASE_URL:
        return []

    params = {'start': start, 'end': end} if start is not None and end is not None else None
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
            async with session.get(f'{LINE_EVENT_BASE_URL}/event/{SITE}', params=params) as response:
                response.raise_for_status()
                return await response.json(content_type=None)
    except (aiohttp.ClientError, TimeoutError, ValueError):
        return []
