export interface NewUserData {
  Account: string;
  CardId: string;
  Balance: number;
  Name: string;
}

export interface UserData extends NewUserData {
  UserId: number;
  Phone: string | null;
}

export interface UserDetailData extends UserData {
  Permission: number;
  LineUid: string | null;
  Email: string | null;
  Address: string | null;
  Note: string | null;
  Deactive: number;
  PricingRate: number;
  LastUpdate: number;
}

export interface ChargerList {
  ChargerId: string;
  IP: string | null;
  Alias: string | null;
  Connectors: number;
  Online: number;
  IsConnected: number;
}

export interface ChargerDetail extends ChargerList {
  Manufactor: string;
  Model: string | null;
  SerialNumber: string | null;
  FirmwareVersion: string | null;
  RatedPower: number | null;
  Exclusive: string | null;
  LastUpdate: number;
  Mode: string;
}

interface ChargingUser {
  account: string | null;
  name: string | null;
  id_tag: string | null;
  balance: number;
}

interface ChargeSample {
  record_time: number;
  charging_power: number;
  charged_energy: number;
  charge_fee: number;
  meter_value: number;
  elpsed_time: number;
  tou_price: number;
  tou_name: string;
  last_update: number;
}

export interface StatusData {
  charger_id: string;
  alias: string | null;
  ip_addr: string;
  status: Record<'c1' | 'c2', string>;
  error_code: Record<'c1' | 'c2', string>;
  transaction_info: Record<'c1' | 'c2', {
    charging_power: number;
    current_user: ChargingUser;
  }>;
}

export interface TransactionData {
  No: number;
  TransactionId: number;
  ChargerId: string;
  ChargerAlias: string | null;
  Account: string | null;
  CardId: string;
  StartTime: number;
  StopTime: number | null;
  TotalEnergy: number | null;
  Fee: number | null;
}

export interface TransactionDetail {
  info: {
    transaction_id: number;
    charger_id: string;
    alias: string;
    ip_addr: string;
    mode: string;
    meter_start: number;
    start_time: number;
    current_user: ChargingUser;
  };
  data: ChargeSample[];
}

export interface AuditLog {
  [key: string]: string | number | null;
  EventId: number;
  EventName: string;
  Account: string;
  AdminAC: string;
  Name: string | null;
  CardId: string | null;
  Balance: number | null;
  Paid: number | null;
  LastUpdate: number;
}

export interface LineEvent {
  EventId: number;
  EventContent: string | null;
  EventType: string;
  SenderUid: string;
  UpdateTime: number;
}

interface Position {
  x: number;
  y: number;
}

interface FloorCharger extends Position {
  chargerId: string;
  size: number;
  rotate: number;
  marking?: boolean;
}

export interface FloorList {
  Id: number;
  Name: string;
  BgPicture: string | null;
  Svg: {
    singlePlugEV: FloorCharger[];
    twoPlugEV: FloorCharger[];
    text: (Position & { content: string })[];
  };
}

export interface SummerDate {
  start: number;
  end: number;
}

export interface TimePeriod {
  start: number;
  end: number;
  name: string;
  price: number;
}

export interface TouData {
  profile_name: string;
  summer_date: SummerDate;
  data: Record<'summer' | 'non_summer', Record<'normal_day' | 'saturday' | 'sunday', TimePeriod[]>>;
}
