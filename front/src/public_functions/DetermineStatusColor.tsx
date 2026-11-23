import { StatusData } from '../interfaces';

export function determineSPCStatusColor(statusData: StatusData[] | null, chargerId: string, theme: any) {
   const status = statusData ? statusData.find(item => item.charger_id === chargerId)?.status.c1 : '';
   switch (status) {
      case 'Available':
         return theme.palette.success.main;
      case 'Preparing':
         return theme.palette.warning.main;
      case 'Finishing':
         return theme.palette.success.main;
      case 'Charging':
         return theme.palette.error.main;
      case 'SuspendedEV':
         return theme.palette.warning.main;
      default:
         return theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(240,240,240,0.8)';
   }
};

export function determineTPCStatusColorC1(statusData: StatusData[] | null, chargerId: string, theme: any) {
   const status = statusData ? statusData.find(item => item.charger_id === chargerId)?.status.c1 : '';
   switch (status) {
      case 'Available':
         return theme.palette.success.main;
      case 'Preparing':
         return theme.palette.warning.main;
      case 'Finishing':
         return theme.palette.success.main;
      case 'Charging':
         return theme.palette.error.main;
      case 'SuspendedEV':
         return theme.palette.warning.main;
      default:
         return theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(240,240,240,0.8)';
   }
};

export function determineTPCStatusColorC2(statusData: StatusData[] | null, chargerId: string, theme: any) {
   const status = statusData ? statusData.find(item => item.charger_id === chargerId)?.status.c2 : '';
   switch (status) {
      case 'Available':
         return theme.palette.success.main;
      case 'Preparing':
         return theme.palette.warning.main;
      case 'Finishing':
         return theme.palette.success.main;
      case 'Charging':
         return theme.palette.error.main;
      case 'SuspendedEV':
         return theme.palette.warning.main;
      default:
         return theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(240,240,240,0.8)';
   }
};