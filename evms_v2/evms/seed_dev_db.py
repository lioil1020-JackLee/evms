"""Create initial settings and an administrator in a new development database."""

import argparse
import asyncio
from getpass import getpass

import aiomysql

from .public import Tou_Toolbox
from .security import get_password_hash
from .settings import DEFAULT_TOU, SQL_DB


async def seed(username: str, password: str):
    profile = Tou_Toolbox().from_tou_to_sql(DEFAULT_TOU)
    hashed_password = get_password_hash(password)
    async with aiomysql.connect(**SQL_DB) as connection:
        async with connection.cursor() as cursor:
            await cursor.execute('SELECT COUNT(*) FROM `Admin`;')
            if (await cursor.fetchone())[0]:
                raise RuntimeError('Development seed requires an empty Admin table.')

            await cursor.execute(
                'INSERT INTO `Tou` (`ProfileName`, `SummerDate`, `SummerNor`, `SummerSat`, `SummerSun`, '
                '`NonsumNor`, `NonsumSat`, `NonsumSun`, `LastUpdate`) '
                'VALUES (%(ProfileName)s, %(SummerDate)s, %(SummerNor)s, %(SummerSat)s, %(SummerSun)s, '
                '%(NonsumNor)s, %(NonsumSat)s, %(NonsumSun)s, %(LastUpdate)s);',
                profile,
            )
            # Sample limits in watts for a development database without chargers.
            await cursor.execute(
                'INSERT INTO `LiveSettings` (`Name`, `Tou`, `SiteMaxPower`, `ChargerMinPower`) '
                'VALUES (%s, %s, %s, %s);',
                ('Default', profile['ProfileName'], 7000, 1000),
            )
            await cursor.execute(
                'INSERT INTO `Admin` (`username`, `hashed_password`, `permission`) VALUES (%s, %s, %s);',
                (username, hashed_password, 9),
            )
            await connection.commit()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--username', default='dev-admin')
    args = parser.parse_args()
    password = getpass('Development admin password: ')
    if not password:
        parser.error('Enter a nonempty password.')
    asyncio.run(seed(args.username, password))


if __name__ == '__main__':
    main()
