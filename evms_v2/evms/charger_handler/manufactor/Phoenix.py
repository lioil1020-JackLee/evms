import base64
from datetime import datetime, timedelta
class Phoenix_AC:
    def __init__(self):
        pass
    def boot_notification(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        charger_id: str = recv_payload['chargePointModel'] + '_' + recv_payload['chargePointSerialNumber']
        model: str = recv_payload['chargePointModel']
        serial_number: str = recv_payload['chargePointSerialNumber']
        firmware_ver: str = recv_payload['firmwareVersion']
        vendor: str = recv_payload['chargePointVendor']
        return {
            'charger_id': charger_id,
            'model': model,
            'serial_number': serial_number,
            'firmware_ver': firmware_ver,
            'vendor': vendor
        }

    def heartbeat(self, recv_msg: list)-> dict:
        return {}
    def status_notification(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        connector_id: int = recv_payload['connectorId']
        error_code: str = recv_payload['errorCode']
        info: str = ':'
        status: str = recv_payload['status']
        timestamp: str = recv_payload['timestamp']
        try:
            info += recv_payload['vendorErrorCode']
        except:
            pass

        return {
            'connector_id': connector_id,
            'error_code': error_code,
            'info': info,
            'status': status,
            'timestamp': timestamp
        }

    def authorize(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        id_tag: str = recv_payload['idTag']

        return {
            'id_tag': id_tag
        }

    def start_transaction(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        connector_id: int = recv_payload['connectorId']
        id_tag: str = recv_payload['idTag']
        meter_start: float = recv_payload['meterStart'] /1000
        timestamp: str = recv_payload['timestamp']

        return {
            'connector_id': connector_id,
            'id_tag': id_tag,
            'meter_start': meter_start,
            'timestamp': timestamp
        }

    def meter_values(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        connector_id: int = recv_payload['connectorId']
        transaction_id: int = recv_payload['transactionId']
        meter_kwh: float = 0
        meter_kw: float = 0
        meter_a: float = 0
        meter_v: float = 0
        timestamp: str = recv_payload['meterValue'][0]['timestamp']

        for sample_value in recv_payload['meterValue'][0]['sampledValue']:
            if sample_value['measurand'] == 'Current.Import' and sample_value['phase'] == 'L1':
                meter_a = float(sample_value['value'])
            elif sample_value['measurand'] == 'Energy.Active.Import.Register':
                meter_kwh = float(sample_value['value']) / 1000
            elif sample_value['measurand'] == 'Power.Active.Import':
                meter_kw = float(sample_value['value']) / 1000
            elif sample_value['measurand'] == 'Voltage' and sample_value['phase'] == 'L1':
                meter_v = float(sample_value['value'])

        return {
            'connector_id': connector_id,
            'transaction_id': transaction_id,
            'meter_kwh': meter_kwh,
            'meter_kw': meter_kw,
            'meter_a': meter_a,
            'meter_v': meter_v,
            'timestamp': timestamp
        }

    def stop_transaction(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        transaction_id = recv_payload['transactionId']
        meter_stop = recv_payload['meterStop'] / 1000
        reason = recv_payload['reason']
        timestamp: str = recv_payload['timestamp']
        return {
            'transaction_id': transaction_id,
            'meter_stop': meter_stop,
            'reason': reason,
            'timestamp': timestamp
        }

    def data_transfer(self, recv_msg: list)-> dict:

        return {}

    def get_power_limit_payload(self, connector_id: int, transaction_id: int, power_limit: float, unit: str, off_peak:bool = False):
        msg: list = []
        current_time = datetime.utcnow()
        # transaction_id = self.charger_info.transaction_info[f'c{connector_id}']['transaction_id']
        limit = power_limit * 1000 if unit == 'kw' else power_limit
        profile = {
            "connectorId": connector_id,
            "csChargingProfiles": {
                "chargingProfileId": 2,
                "transactionId": transaction_id,
                "stackLevel": 2,
                "chargingProfilePurpose": "TxProfile",
                "chargingProfileKind": "Absolute",
                "chargingSchedule": {
                    "chargingRateUnit": "W",
                    "chargingSchedulePeriod": [{"startPeriod": 0, "limit": limit, "numberPhases": 1}],
                }
            }
        }
        if off_peak == True:
            formatted_time = current_time.strftime('%Y-%m-%dT%H:%M:%SZ')
            tomorrow = current_time + timedelta(days = 1)
            formatted_tomorrow = tomorrow.strftime('%Y-%m-%dT%H:%M:%SZ')
            profile['csChargingProfiles']["validFrom"] = formatted_time
            profile['csChargingProfiles']["validTo"] = formatted_tomorrow

        raw_id = f'remoteStop-{int(current_time.timestamp())}'
        msg_id = base64.b64encode(raw_id.encode()).decode()
        # msg_id = '123456'
        msg = [2, msg_id, 'SetChargingProfile', profile]
        return msg

    def should_keep_data_first(self):
        return False
