class TongYa_7kw:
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
        timestamp: str = recv_payload['timestamp'][:-5] + 'Z'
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
        meter_start: int|float = recv_payload['meterStart']/1000
        timestamp: str = recv_payload['timestamp'][:-5] + 'Z'
        return {
            'connector_id': connector_id,
            'id_tag': id_tag,
            'meter_start': meter_start,
            'timestamp': timestamp
        }
    def meter_values(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        connector_id = recv_payload['connectoId']
        transaction_id = recv_payload['transactionId']
        timestamp = recv_payload['meterValue'][0]['timestamp'][:-5] + 'Z'
        sampled_value = recv_payload['meterValue'][0]['sampledValue']
        meter_kwh = sampled_value[0] / 1000
        meter_kw = sampled_value[1] / 1000
        meter_a = sampled_value[3]
        meter_v = sampled_value[2]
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
        timestamp = recv_payload['timestamp'][:-5] + 'Z'
        return {
            'transaction_id': transaction_id,
            'meter_stop': meter_stop,
            'reason': reason,
            'timestamp': timestamp
        }

    def data_transfer(self, recv_msg: list)-> dict:
        return {}

    def should_keep_data_first(self):
        return True
