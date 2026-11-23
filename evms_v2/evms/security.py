from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel

from .public import Link_MySQL
from .settings import JWT_SECRET, SQL_DB


ALGORITHM = 'HS256'
my_sql = Link_MySQL(SQL_DB)
pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')
oauth2_scheme = OAuth2PasswordBearer(tokenUrl='login')


class Token(BaseModel):
    access_token: str
    token_type: str


class ApiUser(BaseModel):
    username: str


class ApiUserInDB(ApiUser):
    hashed_password: str
    permission: int


def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password):
    return pwd_context.hash(password)


async def get_user(username: str | None):
    if username is None:
        return None
    sql = 'SELECT `username`, `hashed_password`, `permission` FROM `Admin` WHERE `username` = %s;'
    result = await my_sql.link_and_exec(sql, params=(username,))
    return ApiUserInDB(**result[0]) if result else None


async def authenticate_user(username: str, password: str):
    user = await get_user(username)
    if not user or not verify_password(password, user.hashed_password):
        return False
    return user


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    if not JWT_SECRET:
        raise RuntimeError('Set EVMS_JWT_SECRET before issuing login tokens.')
    expires_at = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=15))
    return jwt.encode({**data, 'exp': expires_at}, JWT_SECRET, algorithm=ALGORITHM)


async def get_current_user(request: Request, token: str = Depends(oauth2_scheme)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail='Could not validate credentials',
        headers={'WWW-Authenticate': 'Bearer'},
    )
    if not JWT_SECRET:
        raise credentials_exception
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGORITHM])
    except JWTError:
        raise credentials_exception from None
    user = await get_user(payload.get('sub'))
    if user is None:
        request.state.api_user = None
        raise credentials_exception

    request.state.api_user = [user.username, user.permission]
    return user


async def get_current_active_user(current_user: ApiUser = Depends(get_current_user)):
    return current_user


if __name__ == '__main__':
    from getpass import getpass

    print(get_password_hash(getpass('Password to hash: ')))
