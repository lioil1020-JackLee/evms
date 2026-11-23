import { useEffect, useState, useRef } from 'react';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import { Box, Typography, Divider, Button, TableSortLabel, TextField, useTheme } from '@mui/material';
import MyDatePicker from '../../../public_functions/DatePicker';
import dayjs, { Dayjs } from 'dayjs';
import RemoveIcon from '@mui/icons-material/Remove';
import utc from 'dayjs/plugin/utc';
import { apiGet } from '../../../public_functions/ApiFunctions';
import { AuditLog } from '../../../interfaces';
import { useAlert } from '../../../public_components/AlertContext';
import { formatToTaiwanTime } from '../../../public_functions/FormatToTaiwanTime';
import Papa from 'papaparse';
import { useKeyboard } from '../../../public_components/KeyBoardContext';

dayjs.extend(utc);
type Order = 'asc' | 'desc';
const columns = [
   '時間','帳號','操作員帳號','金額'
]

export default function AccountingPagePaid() {
   const [startDate, setStartDate] = useState<Dayjs | null>(null);
   const [endDate, setEndDate] = useState<Dayjs | null>(null);
   const [searchStart, setSearchStart] = useState<number | null>(null);
   const [searchEnd, setSearchEnd] = useState<number | null>(null);
   const [allData, setAllData] = useState<AuditLog[] | undefined>(undefined);
   const [showingData, setShowingData] = useState<AuditLog[] | undefined>(undefined);
   const [oneAccountData, setOneAccountData] = useState<AuditLog[] | undefined>(undefined);
   const [order, setOrder] = useState<Order>('asc');
   const [inputAccount, setInputAccount] = useState<string>('');
   const { showError } = useAlert();
   const tableContainerRef = useRef<HTMLDivElement>(null);
   const theme = useTheme();
   const { openKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      const getAllLog = async () => {
         const url = 'administration/auditLog';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setAllData(json);
         }
      };
      getAllLog();
   },[]);

   const handleStartDateChange = (date: Dayjs | null) => {
      const timestamp = dayjs(date).utc().valueOf();
      setStartDate(date);
      setSearchStart(timestamp/1000);
   };

    const handleEndDateChange = (date: Dayjs | null) => {
      const timestamp = dayjs(date).utc().valueOf();
      setEndDate(date);
      setSearchEnd(timestamp/1000+86400);
   };

   const handleClean = () => {
      setEndDate(null);
      setStartDate(null);
      setSearchStart(null);
      setSearchEnd(null);
      setShowingData(undefined);
      setOneAccountData(undefined);
      setInputAccount('');
   };

   const handleSearch = () => {
      if (allData) {
         if (searchStart && searchEnd) {
            const data = allData.filter(
               item => item.LastUpdate >= searchStart && item.LastUpdate <= searchEnd && item.Paid !== null
            ).reverse();
            setShowingData(data);
         } else {
            showError('日期未選擇');
         }
      } else {
         showError('無法取得紀錄')
      }
   };

   const handleChangeSort = () => {
      if (tableContainerRef.current) {
         tableContainerRef.current.scrollTop = 0;
      }
      setShowingData(prev => {
         if (prev) {
            return [...prev].reverse();
         }
         return prev;
      });
      setOneAccountData(prev => {
         if (prev) {
            return [...prev].reverse();
         }
         return prev;
      });
      if (order === 'asc') {
         setOrder('desc');
      } else {
         setOrder('asc');
      }
   };

   const csvData = showingData ?
      oneAccountData && oneAccountData.length > 0 ?
         oneAccountData.map(item => {
            return {
               '時間' : formatToTaiwanTime(item.LastUpdate),
               '帳號' : item.Account,
               '操作員帳號' : item.AdminAC,
               '金額' : item.Paid
            }
         })
         :
         showingData.map(item => {
            return {
               '時間' : formatToTaiwanTime(item.LastUpdate),
               '帳號' : item.Account,
               '操作員帳號' : item.AdminAC,
               '金額' : item.Paid
            }
         })
   : [];

   const handleDownload = () => {
      const BOM = "\uFEFF";
      const csv = Papa.unparse(csvData, {
         header: true,
         columns: columns
      });

      const blob = new Blob([BOM + csv], {type: 'text/csv;charset=utf-8;'});
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');

      a.href = url;
      a.download = '卡片儲值報表.csv';
      a.click();
      window.URL.revokeObjectURL(url);
   };

   const totalPaid = showingData ?
      oneAccountData && oneAccountData.length > 0 ?
         oneAccountData.reduce((sum, item) => sum + item.Paid!, 0)
         :
         showingData.reduce((sum, item) => sum + item.Paid!, 0)
   : 0;

   const handleChangeInputAccount = (account: string) => {
      setInputAccount(account);
   };

   const handleAccountFilter = () => {
      if (showingData && inputAccount) {
         const data = showingData.filter(item => item.Account === inputAccount);
         setOneAccountData(data);
         if (data.length === 0) {
            showError('查無此帳號');
         }
      } else {
         setOneAccountData(undefined);
      }
   };

   const handleInputAccountKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter') {
         handleAccountFilter();
      }
   };

   return (
      <>
         <Box display={'flex'} px={1} pb={2} alignItems={'center'} >
            <Typography pr={2} >選擇時段</Typography>
            <MyDatePicker
               initialDate={startDate}
               minDate={undefined}
               onDateChange={handleStartDateChange}
               info={'起始日期'}
            />
            <RemoveIcon />
            <MyDatePicker
               initialDate={endDate}
               minDate={startDate ? startDate : undefined}
               onDateChange={handleEndDateChange}
               info={'結束日期'}
            />
            <Box pl={2} display={startDate || endDate ? 'block' : 'none'} >
               <Button variant="outlined" color="error" onClick={handleClean} >清除</Button>
            </Box>
            <Box pl={2} flexGrow={1} >
               <Button variant="outlined" onClick={handleSearch} >送出</Button>
            </Box>
            {showingData &&
               <>
                  <Typography pr={2} >帳號過濾</Typography>
                  <TextField
                     autoComplete='off'
                     size='small'
                     value={inputAccount}
                     onChange={(e) => handleChangeInputAccount(e.target.value)}
                     onClick={() => {
                        if (openKeyboard) {
                           handleChangeInputAccount(inputValue)
                        }
                     }}
                     onKeyDown={handleInputAccountKeyDown}
                     placeholder='輸入帳號'
                     sx={{ mr:1 }}
                  />
                  <Button variant='outlined' onClick={() => handleAccountFilter()}>
                     輸入
                  </Button>
                  <Typography px={2} >下載表單</Typography>
                  <Button variant='outlined' onClick={() => handleDownload()}>
                     CSV
                  </Button>
               </>
            }
         </Box>
         <TableContainer component={Paper} sx={{ maxHeight: '60vh' }} ref={tableContainerRef} >
            <Divider />
            <Table stickyHeader>
               <TableHead>
                  <TableRow sx={{ '& .MuiTableCell-root':{bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main': 'rgba(230,235,237,1)'} }} >
                     <TableCell sortDirection={'asc'} >
                        時間
                        <TableSortLabel
                           active={true}
                           direction={order}
                           onClick={() => handleChangeSort()}
                        />
                     </TableCell>
                     <TableCell>用戶帳號</TableCell>
                     <TableCell>操作者帳號</TableCell>
                     <TableCell align="right">{`金額(元)`}</TableCell>
                  </TableRow>
               </TableHead>
               <TableBody>
                  {showingData && showingData.length > 0 ?
                     oneAccountData && oneAccountData.length > 0 ?
                        oneAccountData.map((item) => (
                           <TableRow
                              key={item.LastUpdate}
                           >
                              <TableCell component="th" scope="row">
                                 {formatToTaiwanTime(item.LastUpdate)}
                              </TableCell>
                              <TableCell>{item.Account}</TableCell>
                              <TableCell>{item.AdminAC}</TableCell>
                              <TableCell
                                 align="right"
                                 color={item.Paid ? item.Paid >= 0 ? 'success.main' : 'error.main' : ''}
                              >
                                 {item.Paid}
                              </TableCell>
                           </TableRow>
                        ))
                        :
                        showingData.map((item) => (
                           <TableRow
                              key={item.LastUpdate}
                           >
                              <TableCell component="th" scope="row">
                                 {formatToTaiwanTime(item.LastUpdate)}
                              </TableCell>
                              <TableCell>{item.Account}</TableCell>
                              <TableCell>{item.AdminAC}</TableCell>
                              <TableCell
                                 align="right"
                                 color={item.Paid ? item.Paid >= 0 ? 'success.main' : 'error.main' : ''}
                              >
                                 {item.Paid}
                              </TableCell>
                           </TableRow>
                        ))
                     :
                     <TableRow>
                        <TableCell>無資料</TableCell>
                        <TableCell></TableCell>
                        <TableCell></TableCell>
                        <TableCell></TableCell>
                     </TableRow>
                  }
                  <TableRow>
                     <TableCell colSpan={3}>總計</TableCell>
                     <TableCell align="right" >{totalPaid}</TableCell>
                  </TableRow>
               </TableBody>
            </Table>
         </TableContainer>
      </>
   );
}
