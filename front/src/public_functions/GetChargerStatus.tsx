import { ChargerList, StatusData } from "../interfaces"
import { ListItemIcon, Box, Tooltip, useTheme } from "@mui/material"
import CheckCircleOutlineOutlinedIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import FlashOffOutlinedIcon from '@mui/icons-material/FlashOffOutlined';
import FlashOnOutlinedIcon from '@mui/icons-material/FlashOnOutlined';
import HighlightOffOutlinedIcon from '@mui/icons-material/HighlightOffOutlined';

interface GetChargerStatusProps {
   statusData: StatusData[] | null;
   twoPlugChargerList: string[];
   id: string;
}

const determineStatusIcon = (status: string) => {
   switch(status) {
      case 'Available':
         return (
            <Tooltip title="可使用" >
               <CheckCircleOutlineOutlinedIcon fontSize="small" color="success" />
            </Tooltip>
         );
      case 'Preparing':
         return (
            <Tooltip title="插樁未供電/排隊中" >
               <FlashOffOutlinedIcon fontSize="small" color="warning" />
            </Tooltip>
         );
      case 'Finishing':
         return (
            <Tooltip title="可使用" >
               <CheckCircleOutlineOutlinedIcon fontSize="small" color="success" />
            </Tooltip>
         );
      case 'Charging':
         return (
            <Tooltip title="充電中" >
               <FlashOnOutlinedIcon fontSize="small" color="error" />
            </Tooltip>
         );
      case 'SuspendedEV':
         return (
            <Tooltip title="插樁未供電/排隊中" >
               <FlashOffOutlinedIcon fontSize="small" color="warning" />
            </Tooltip>
         );
      default:
         return <HighlightOffOutlinedIcon />;
   }
};

export default function GetChargerStatus({statusData, twoPlugChargerList, id}: GetChargerStatusProps) {
   const thisChargerStatusData = statusData?.find(item => item.charger_id === id);
   const theme = useTheme();

   return (
      <>
         {thisChargerStatusData ?
            twoPlugChargerList.filter(twoId => twoId === id).length === 1 ?
               <Box
                  sx={{
                     display: 'flex',
                     alignItems: 'center',
                     justifyContent: 'end'
                  }}
               >
                  <ListItemIcon>
                     槍1 {determineStatusIcon(thisChargerStatusData.status.c1)}
                  </ListItemIcon>
                  <ListItemIcon>
                     槍2 {determineStatusIcon(thisChargerStatusData.status.c2)}
                  </ListItemIcon>
               </Box>
               :
               <ListItemIcon
                  sx={{
                     alignItems: 'center',
                     justifyContent: 'end'
                  }}
               >
                  {determineStatusIcon(thisChargerStatusData.status.c1)}
               </ListItemIcon>
            :
            <ListItemIcon sx={{
               color: 'darkbutton.light'
            }}>
               <HighlightOffOutlinedIcon />
               未連線
            </ListItemIcon>
         }
      </>
   )
}
