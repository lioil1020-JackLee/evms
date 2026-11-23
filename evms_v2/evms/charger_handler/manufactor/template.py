class Template():
    def __init__(self):
        pass
    def boot_notification(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        return {
            'charger_id': str,
            'model': str,
            'serial_number': str,
            'firmware_ver': str,
            'vendor': str
        }
    def heartbeat(self, recv_msg: list)-> dict:
        return {}
    def status_notification(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        return {
            'connector_id': int,
            'error_code': str,
            'info': str,
            'status': str,
            'timestamp': str
        }
    def authorize(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        return {
            'id_tag': str
        }
    def start_transaction(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        return {
            'connector_id': int,
            'id_tag': str,
            'meter_start': int|float,
            'timestamp': str
        }
    def meter_values(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        return {
            'connector_id': int,
            'transaction_id': int,
            'meter_kwh': int|float,
            'meter_kw': int|float,
            'meter_a': int|float,
            'meter_v': int|float,
            'timestamp': str
        }
    def stop_transaction(self, recv_msg: list)-> dict:
        recv_payload: dict = recv_msg[3]
        return {
            'transaction_id': int,
            'meter_stop': int|float,
            'reason': str,
            'timestamp': str
        }

    def data_transfer(self, recv_msg: list)-> dict:
        return {}
