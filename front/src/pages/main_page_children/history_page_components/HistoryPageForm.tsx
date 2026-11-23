import { Divider, TableSortLabel, Table, TableBody, TableCell,
   TableContainer, TableHead, TableRow, Paper, Typography, Box, Button, useTheme } from '@mui/material';
import { AuditLog } from '../../../interfaces';
import { formatToTaiwanTime } from '../../../public_functions/FormatToTaiwanTime';
import { useEffect, useState, useRef } from 'react';
import HistoryPageFormDetail from './HistoryPageFormDetail';

interface HistoryPageFormProps {
   showingData: AuditLog[] | undefined;
}

type Order = 'asc' | 'desc';


function formatToChinese (id: string) {
   switch (id) {
     case 'CREATE':
       return '新增用戶';
     case 'UPDATE':
       return '更新用戶資料';
     case 'DELETE':
       return '刪除用戶';
     case 'PAYMENT':
       return '卡片儲值';
     default:
       return ''
   }
 };

export default function HistoryPageForm({ showingData }: HistoryPageFormProps) {
   const [order, setOrder] = useState<Order>('desc');
   const [data, setData] = useState<AuditLog[] | []>([]);
   const [detailDialogOpen, setDetailDialogOpen] = useState<boolean>(false);
   const [selectedData, setSelectedData] = useState<AuditLog | undefined>(undefined);
   const tableContainerRef = useRef<HTMLDivElement>(null);
   const theme = useTheme();

   useEffect(() => {
      if (showingData) {
         setData(showingData);
      }
   },[showingData]);

   useEffect(() => {
      if (data.length > 0) {
         if (tableContainerRef.current) {
            tableContainerRef.current.scrollTop = 0;
         }
      }
   },[data])


   const handleChangeSort = () => {
      setData(prev => {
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

   const handleOpenDetail = (item: AuditLog) => {
      setDetailDialogOpen(true);
      setSelectedData(item);
   };

   const handleCloseDetail = () => {
      setDetailDialogOpen(false);
   };

   return (
      <Box px={'24px'} pt={'15px'} >
         <TableContainer component={Paper} sx={{ maxHeight: '60vh' }} ref={tableContainerRef} >
            <Divider />
            <Table stickyHeader>
               <TableHead>
                  <TableRow sx={{ '& .MuiTableCell-root':{bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main': 'rgba(230,235,237,1)'} }} >
                     <TableCell sortDirection={'asc'}>
                        時間
                        <TableSortLabel
                              active={true}
                              direction={order}
                              onClick={() => handleChangeSort()}
                           />
                     </TableCell>
                     <TableCell>帳號</TableCell>
                     <TableCell>用戶姓名</TableCell>
                     <TableCell>事件名稱</TableCell>
                     <TableCell>操作員帳號</TableCell>
                  </TableRow>
               </TableHead>
               <TableBody>
                  {data.length > 0 ?
                     data.map((item) => (
                        <TableRow
                           key={item.LastUpdate}
                           hover
                           sx={{ cursor: 'pointer' }}
                           onClick={() => handleOpenDetail(item)}
                        >
                           <TableCell component="th" scope="row" width="300px" >
                              {formatToTaiwanTime(item.LastUpdate)}
                           </TableCell>
                           <TableCell width="300px" >{item.Account}</TableCell>
                           <TableCell width="300px" >{item.Name}</TableCell>
                           <TableCell width="250px" >{formatToChinese(item.EventName)}</TableCell>
                           <TableCell width="250px" >{item.AdminAC}</TableCell>
                        </TableRow>
                     ))
                     :
                     <TableRow>
                        <TableCell colSpan={7} >無資料</TableCell>
                     </TableRow>
                  }
               </TableBody>
            </Table>
         </TableContainer>
         <HistoryPageFormDetail
            open={detailDialogOpen}
            handleClose={handleCloseDetail}
            data={selectedData}
         />
      </Box>

   );
}
