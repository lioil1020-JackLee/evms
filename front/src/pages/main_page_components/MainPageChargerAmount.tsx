import { Stack, Tooltip, Typography } from '@mui/material';
import SettingsInputSvideoIcon from '@mui/icons-material/SettingsInputSvideo';
import CheckCircleOutlineOutlinedIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import FlashOffOutlinedIcon from '@mui/icons-material/FlashOffOutlined';
import FlashOnOutlinedIcon from '@mui/icons-material/FlashOnOutlined';
import HighlightOffOutlinedIcon from '@mui/icons-material/HighlightOffOutlined';
import { StatusData } from '../../interfaces';
import { useEffect, useState } from 'react';
import { useData } from '../../public_components/ChargerContext';
import { useMessage } from '../../public_components/MessageContext';
import { getCurrentTime } from '../../public_functions/CurrentTime';

interface MainPageChargerAmountProps {
   statusData: StatusData[] | null;
}

export default function MainPageChargerAmount ( { statusData }:MainPageChargerAmountProps ) {
   const [allEV, setAllEV] = useState<number>(0);
   const [availableEV, setAvailableEV] = useState<number>(0);
   const [NonPowerEV, setNonPowerEV] = useState<number>(0);
   const [chargingEV, setChargingEV] = useState<number>(0);
   const { data, refreshChargerData } = useData();
   const { addMessage } = useMessage();

   useEffect(() => {
      refreshChargerData();
   },[]);

   useEffect(() => {
      if (data) {
         const sum = data.reduce((accumulator, object) => {
            return accumulator + object.Connectors;
         }, 0);
         setAllEV(sum);
      }
   },[data]);

   useEffect(() => {
      if (statusData) {
         const availableChargersC1 = statusData.filter(item => item.status.c1 === 'Available');
         const availableChargersC2 = statusData.filter(item => item.status.c2 === 'Available');
         const preparingChargersC1 = statusData.filter(item => item.status.c1 === 'Preparing');
         const preparingChargersC2 = statusData.filter(item => item.status.c2 === 'Preparing');
         const suspendedEVChargersC1 = statusData.filter(item => item.status.c1 === 'SuspendedEV');
         const suspendedEVChargersC2 = statusData.filter(item => item.status.c2 === 'SuspendedEV');
         const finishingChargersC1 = statusData.filter(item => item.status.c1 === 'Finishing');
         const finishingChargersC2 = statusData.filter(item => item.status.c2 === 'Finishing');
         const chargingChargersC1 = statusData.filter(item => item.status.c1 === 'Charging');
         const chargingChargersC2 = statusData.filter(item => item.status.c2 === 'Charging');
         setAvailableEV(
            availableChargersC1.length + availableChargersC2.length +
            finishingChargersC1.length + finishingChargersC2.length
         );
         setNonPowerEV(
            preparingChargersC1.length + preparingChargersC2.length +
            suspendedEVChargersC1.length + suspendedEVChargersC2.length
         );
         setChargingEV(
            chargingChargersC1.length + chargingChargersC2.length
         );
      }
   },[statusData]);

   const onlineEV = availableEV + NonPowerEV + chargingEV;

   return (
      <Stack direction={'row'} spacing={2} mr={2} >
         <Tooltip title="總槍數">
            <SettingsInputSvideoIcon />
         </Tooltip>
         <Typography variant="body1">{allEV}</Typography>
         <Tooltip title="可使用">
            <CheckCircleOutlineOutlinedIcon color="success" />
         </Tooltip>
         <Typography variant="body1">{availableEV}</Typography>
         <Tooltip title="插樁未充電/排隊中">
            <FlashOffOutlinedIcon color="warning" />
         </Tooltip>
         <Typography variant="body1">{NonPowerEV}</Typography>
         <Tooltip title="充電中">
            <FlashOnOutlinedIcon color="error" />
         </Tooltip>
         <Typography variant="body1">{chargingEV}</Typography>
         <Tooltip title="未連線">
            <HighlightOffOutlinedIcon />
         </Tooltip>
         <Typography variant="body1">{allEV - onlineEV}</Typography>
      </Stack>
   );
}
