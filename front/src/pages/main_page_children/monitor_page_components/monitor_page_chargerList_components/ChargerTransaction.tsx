import { List, ListItemText, ListItemButton, Divider, Box, Button } from "@mui/material"
import RefreshIcon from '@mui/icons-material/Refresh';
import { formatToTaiwanTime } from "../../../../public_functions/FormatToTaiwanTime";
import { TransactionData } from "../../../../interfaces";
import TransactionSearchBar from "./TransactionSearchBar";
import { useState } from "react";
import dayjs, { Dayjs } from "dayjs";
import { useTheme } from "@mui/material";

interface ChargerTransactionProps {
   contentHeight: string;
   showingLog: TransactionData[];
   handleOpenLogDetail: (SCI: string, STI: number, SNo: number) => void;
   handleCELogRefresh: () => void;
}

export default function ChargerTransaction({
   contentHeight, showingLog, handleOpenLogDetail, handleCELogRefresh
}: ChargerTransactionProps) {
   const [searchLabel, setSearchLabel] = useState('');
   const [selectedDay, setSelectedDay] = useState<Dayjs | null>(null)
   const [selectedDayUTC, setSelectedDayUTC] = useState<number | null>(null)
   const theme = useTheme();

   const handleSearchLabelChange = (label: string) => {
      setSearchLabel(label)
   }

   const handleCleanSearchLabel = () => {
      setSearchLabel('')
   }

   const handleStartDateChange = (date: Dayjs | null) => {
      const timestamp = dayjs(date).utc().valueOf();
      setSelectedDay(date);
      setSelectedDayUTC(timestamp / 1000);
   };

   const handleCleanDateFilter = () => {
      setSelectedDay(null)
      setSelectedDayUTC(null)
      setSearchLabel('')
   }

   const labelFilterLog = showingLog.filter(item =>
      item.No.toString().includes(searchLabel) ||
      item.ChargerAlias?.toLowerCase().includes(searchLabel.toLowerCase()) ||
      item.Account?.toLowerCase().includes(searchLabel.toLowerCase())
   )

   const dateFilterLog = selectedDayUTC ? labelFilterLog.filter(item =>
      item.StartTime >= selectedDayUTC && item.StartTime <= selectedDayUTC + 86400
   ) :
      labelFilterLog

   return (
      <>
         <TransactionSearchBar
            searchLabel={searchLabel}
            selectedDay={selectedDay}
            handleStartDateChange={handleStartDateChange}
            handleSearchLabelChange={handleSearchLabelChange}
            handleCleanSearchLabel={handleCleanSearchLabel}
            handleCleanDateFilter={handleCleanDateFilter}
         />
         <List
            sx={{
               overflow: 'auto',
               height: contentHeight
            }}
         >
            {dateFilterLog.map((item) => (
               <ListItemButton
                  key={item.StartTime}
                  onClick={() => handleOpenLogDetail(item.ChargerId, item.TransactionId, item.No)}
               >
                  <ListItemText
                     primary={`編號:  ${item.No}`}
                     secondary={item.ChargerAlias}
                     sx={{ width: '15%' }}
                  >
                  </ListItemText>
                  <ListItemText
                     sx={{ width: '15%', color: 'darkbutton.light' }}
                  >
                     使用者: <em style={{ color: theme.palette.primary.main }}>{item.Account}</em>
                  </ListItemText>
                  <ListItemText
                     primary={`開始時間: ${formatToTaiwanTime(item.StartTime)}`}
                     sx={{
                        width: '35%', color: item.StartTime === null ? 'error.main' : 'success.main',
                        textAlign: 'end'
                     }}
                  />
                  <ListItemText
                     primary={`結束時間: ${formatToTaiwanTime(item.StopTime)}`}
                     sx={{
                        width: '35%', color: item.StopTime === null ? 'error.main' : 'success.main',
                        textAlign: 'end'
                     }}
                  />
               </ListItemButton>
            ))
            }
         </List>
         <Divider />
         <Box p={1} display={'flex'} width={'100%'} justifyContent={'flex-end'} >
            <Button startIcon={<RefreshIcon color="primary" />} onClick={handleCELogRefresh} >
               刷新
            </Button>
         </Box>
      </>
   )
}
