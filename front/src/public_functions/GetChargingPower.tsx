import { StatusData } from "../interfaces";
import { Box, ListItemText, useTheme } from "@mui/material";

interface GetChargingPowerProps {
   statusData: StatusData[] | null;
   twoPlugChargerList: string[];
   id: string;
}

export default function GetChargingPower({statusData, twoPlugChargerList, id}: GetChargingPowerProps) {
   const thisChargerStatusData = statusData?.find(item => item.charger_id === id);
   const theme = useTheme();
   return (
      <>
         {thisChargerStatusData ?
            twoPlugChargerList.filter(twoId => twoId === id).length === 1 ?
               <Box>
                  <ListItemText sx={{ color: 'darkbutton.light', width: '15%' }}>
                     槍1充電瓦數: <em style={{ color: theme.palette.primary.main }}>{thisChargerStatusData.transaction_info.c1.charging_power}</em>
                  </ListItemText>
                  <ListItemText sx={{ color: 'darkbutton.light', width: '15%' }}>
                     槍2充電瓦數: <em style={{ color: theme.palette.primary.main }}>{thisChargerStatusData.transaction_info.c2.charging_power}</em>
                  </ListItemText>
               </Box>
               :
               <ListItemText sx={{ color: 'darkbutton.light', width: '15%' }}>
                  充電瓦數: <em style={{ color: theme.palette.primary.main }}>{thisChargerStatusData.transaction_info.c1.charging_power}</em>
               </ListItemText>
            :
            <ListItemText sx={{ color: 'darkbutton.light', width: '15%' }}>
               充電瓦數: <em style={{ color: theme.palette.primary.main }}>0</em>
            </ListItemText>
         }
      </>
   )

}
