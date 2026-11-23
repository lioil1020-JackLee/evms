import { Menu, Box, Stack, Typography, useTheme, } from "@mui/material";
import { useEffect, useState } from "react";
import { StatusData } from "../../../interfaces";
import { useData } from "../../../public_components/ChargerContext";
import { useOutletContext } from "react-router-dom";

interface ChargerSvgInfoMenuProps {
   anchorEl: Element | null;
   open: boolean;
   chargerId: string;
   handleClose: () => void;
}

const determineStatus = (status: string) => {
   switch(status) {
      case 'Available':
         return '可使用';
      case 'Preparing':
         return '插樁未供電/排隊中';
      case 'Finishing':
         return '可使用';
      case 'Charging':
         return '充電中';
      case 'SuspendedEV':
         return '插樁未供電/排隊中';
      default:
         return '未連線';
   }
};

export default function ChargerSvgInfoMenu ({ anchorEl, open, chargerId, handleClose }: ChargerSvgInfoMenuProps) {
   const [chargerStatusData, setChargerStatusData] = useState<StatusData | undefined>(undefined);

   const statusData: StatusData[] | null = useOutletContext();
   const { twoPlugChargerList } = useData();
   const theme = useTheme();

   useEffect(() => {
      if (chargerId && statusData) {
         const foundItem = statusData.find(item => item.charger_id === chargerId);
         setChargerStatusData(foundItem);
      } else {
         setChargerStatusData(undefined);
      }
   }, [chargerId, statusData]);

   return (
      <Menu
         anchorEl={anchorEl}
         anchorOrigin={{
            vertical: 'top',
            horizontal: 'right',
         }}
         transformOrigin={{
            vertical: 'top',
            horizontal: 'left',
         }}
         open={open}
         onClose={handleClose}
         sx={{
            '& .MuiMenu-paper':{
               ml: 1,
               width: '40vh',
               boxShadow: 8,
               border:3,
               borderColor: 'divider',
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(220,220,220,0.2)',
               backdropFilter: 'blur(5px)'
            }
         }}
      >
         <Box>
            {chargerStatusData ?
               <Stack spacing={2} m={2} px={2} >
                  <Typography>{'充電樁名稱: '+chargerStatusData.alias}</Typography>
                  <Typography>{'充電樁ID: '+chargerStatusData.charger_id}</Typography>
                  <Typography>{'充電樁IP: '+chargerStatusData.ip_addr}</Typography>
                  {twoPlugChargerList.filter(item => item === chargerStatusData.charger_id).length === 1 ?
                     <>
                        <Typography>{'充電樁狀態(槍1): '+ determineStatus(chargerStatusData.status.c1)}</Typography>
                        <Typography>{'充電樁狀態(槍2): '+ determineStatus(chargerStatusData.status.c2)}</Typography>
                     </>
                     :
                     <Typography>{'充電樁狀態: '+ determineStatus(chargerStatusData.status.c1)}</Typography>
                  }
                  <Typography>{'充電功率: '+chargerStatusData.transaction_info.c1.charging_power}</Typography>
                  <Typography>{'使用者: '+chargerStatusData.transaction_info.c1.current_user.account}</Typography>
                  <Typography>{'錯誤碼: '+chargerStatusData.error_code.c1}</Typography>
               </Stack>
               :
               <Typography textAlign={'center'} >充電樁未連線</Typography>
            }
         </Box>
      </Menu>
   );
};
