import { useEffect, useState } from 'react';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import EvStationOutlinedIcon from '@mui/icons-material/EvStationOutlined';
import { Divider } from '@mui/material';
import { TransactionData } from '../../../interfaces';
import { apiGet } from '../../../public_functions/ApiFunctions';
import PowerOutlinedIcon from '@mui/icons-material/PowerOutlined';
import AccountPageFeeDetail from '../accounting_page_components/AccountingPageFeeDetail';
import ChargerInfo from './monitor_page_chargerList_components/ChargerInfo';
import ChargerTransaction from './monitor_page_chargerList_components/ChargerTransaction';

interface MonitorPageChargerListProps {
   contentHeight: string;
}

export default function MonitorPageChargerList({ contentHeight }: MonitorPageChargerListProps) {
   const [value, setValue] = useState(0);
   const [chargingEventLog, setChargingEventLog] = useState<TransactionData[] | undefined>(undefined);
   const [twigger, setTwigger] = useState<number>(0);
   const [openDetail, setOpenDetail] = useState<boolean>(false);
   const [transactionCITI, setTransactionCITI] = useState<{CI: string, TI: number, No: number}>(
      {CI: '', TI: 0, No: 0}
   );

   useEffect(() => {
      const getChargingEventLog = async () => {
         const url = 'administration/transactionLog';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setChargingEventLog(json);
         }
      };

      getChargingEventLog();
   },[twigger, value]);

   const handleCELogRefresh = () => {
      setTwigger(prev => prev + 1);
   };

   const handleOpenLogDetail = (SCI: string, STI: number, SNo: number) => {
      setTransactionCITI({CI: SCI, TI: STI, No: SNo });
      setOpenDetail(true);
   };

   const handleLogDetailClose = () => {
      setOpenDetail(false);
   };

   const showingLog = chargingEventLog ?
   [...chargingEventLog].reverse() : [];

   return (
      <>
         <BottomNavigation
            showLabels
            value={value}
            onChange={(event, newValue) => {
               setValue(newValue);
            }}
            sx={{ bgcolor: 'transparent' }}
         >
            <BottomNavigationAction label="充電樁列表" icon={<EvStationOutlinedIcon />} />
            <BottomNavigationAction label="充電紀錄" icon={<PowerOutlinedIcon />} />
         </BottomNavigation>
         <Divider />
         {value === 0 &&
            <ChargerInfo contentHeight={contentHeight} />
         }
         {value === 1 &&
            <ChargerTransaction
               contentHeight={contentHeight}
               showingLog={showingLog}
               handleCELogRefresh={handleCELogRefresh}
               handleOpenLogDetail={handleOpenLogDetail}
            />
         }
         <AccountPageFeeDetail
            CI={transactionCITI.CI}
            TI={transactionCITI.TI}
            No={transactionCITI.No}
            open={openDetail}
            handleClose={handleLogDetailClose}
         />
      </>
   );
}
