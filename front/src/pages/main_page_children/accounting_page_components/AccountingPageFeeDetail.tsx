import {
   Dialog, DialogContent, Slide, TableContainer, Table, TableHead, TableRow,
   TableCell, TableBody, Paper, Typography, Box, Button, TableSortLabel, useTheme, styled
} from "@mui/material";
import { TransitionProps } from '@mui/material/transitions';
import { forwardRef, useEffect, useState } from "react";
import { apiDownload, apiGet } from "../../../public_functions/ApiFunctions";
import { TransactionDetail } from "../../../interfaces";
import { formatToTaiwanTime } from "../../../public_functions/FormatToTaiwanTime";
import { formatChargerMode } from "../../../public_functions/FormatChargerMode";
import PersonIcon from '@mui/icons-material/Person';
import EvStationIcon from '@mui/icons-material/EvStation';
import PowerIcon from '@mui/icons-material/Power';

const Space = styled('span')`
   width: 10px
`

interface AccountPageFeeDetailProps {
   open: boolean;
   TI: number;
   CI: string;
   No: number;
   handleClose: () => void;
}
type Order = 'asc' | 'desc';

const Transition = forwardRef(function Transition(
   props: TransitionProps & {
      children: React.ReactElement<any, any>;
   },
   ref: React.Ref<unknown>,
) {
   return <Slide direction="up" ref={ref} {...props} />;
});


export default function AccountPageFeeDetail({ TI, CI, No, open, handleClose }: AccountPageFeeDetailProps) {
   const [data, setData] = useState<TransactionDetail | undefined>(undefined);
   const [order, setOrder] = useState<Order>('desc');
   const theme = useTheme();

   useEffect(() => {
      const getTLDetail = async () => {
         const url = `administration/transactionLog/${TI}_${CI}`;
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setData(json);
         }
      };
      if (open) {
         getTLDetail();
      } else {
         setData(undefined);
      }
   }, [open]);

   const handleDownloadJson = () => {
      const url = `administration/transactionLog/${TI}_${CI}`;
      const token = localStorage.getItem('token');
      apiDownload(url, token);
   };

   const handleChangeSort = () => {
      setData(prev => {
         if (prev) {
            return {
               ...prev,
               data: [...prev.data].reverse()
            }
         }
         return prev;
      });
      if (order === 'asc') {
         setOrder('desc')
      } else {
         setOrder('asc');
      }
   };

   return (
      <Dialog
         fullWidth
         maxWidth={'xl'}
         open={open}
         TransitionComponent={Transition}
         onClose={handleClose}
      >
         <DialogContent>
            <Box sx={{ display: 'flex', alignItems: 'center' }} >
               <Typography flexGrow={1} >{`充電事件詳細資料＞編號: ${No}＞TransactionID: ${data ? data.info.transaction_id : ''}`}</Typography>
               <Typography pr={2} >下載</Typography>
               <Button
                  variant="outlined"
                  onClick={handleDownloadJson}
               >
                  JSON
               </Button>
            </Box>
            <Box display={'flex'} alignItems={'center'} color={'darkbutton.light'} >
               <PersonIcon fontSize="small" />
               <Space />
               <Typography variant="subtitle2" py={0.5} >
                  使用者資訊
               </Typography>
            </Box>
            <TableContainer component={Paper} sx={{ mb: 0.5 }} >
               <Table stickyHeader >
                  <TableHead>
                     <TableRow
                        sx={{
                           '& .MuiTableCell-root': {
                              color: theme.palette.mode === 'dark' ? 'primary.main' : 'secondary.main',
                              bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main' : 'rgba(230,235,237,1)'
                           }
                        }}
                     >
                        <TableCell>使用者帳號</TableCell>
                        <TableCell>使用者姓名</TableCell>
                        <TableCell>卡片ID</TableCell>
                        <TableCell>卡片餘額</TableCell>
                     </TableRow>
                  </TableHead>
                  <TableBody>
                     {data ?
                        <TableRow>
                           <TableCell>{data.info.current_user.account}</TableCell>
                           <TableCell>{data.info.current_user.name}</TableCell>
                           <TableCell>{data.info.current_user.id_tag}</TableCell>
                           <TableCell>{data.info.current_user.balance}</TableCell>
                        </TableRow>
                        :
                        <TableRow>
                           <TableCell colSpan={4} >無資料</TableCell>
                        </TableRow>
                     }
                  </TableBody>
               </Table>
            </TableContainer>
            <Box display={'flex'} alignItems={'center'} color={'darkbutton.light'} >
               <EvStationIcon fontSize="small" />
               <Space />
               <Typography variant="subtitle2" py={0.5} >
                  充電樁資訊
               </Typography>
            </Box>
            <TableContainer component={Paper} sx={{ mb: 0.5 }} >
               <Table stickyHeader >
                  <TableHead>
                     <TableRow
                        sx={{
                           '& .MuiTableCell-root': {
                              color: theme.palette.mode === 'dark' ? 'primary.main' : 'secondary.main',
                              bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main' : 'rgba(230,235,237,1)'
                           }
                        }}
                     >
                        <TableCell>充電樁名稱</TableCell>
                        <TableCell>充電樁ID</TableCell>
                        <TableCell>充電樁IP</TableCell>
                        <TableCell>充電樁計費方式</TableCell>
                        <TableCell>初始電表瓦時</TableCell>
                        <TableCell>開始充電時間</TableCell>
                     </TableRow>
                  </TableHead>
                  <TableBody>
                     {data ?
                        <TableRow>
                           <TableCell>{data.info.alias}</TableCell>
                           <TableCell>{data.info.charger_id}</TableCell>
                           <TableCell>{data.info.ip_addr}</TableCell>
                           <TableCell>{formatChargerMode(data.info.mode)}</TableCell>
                           <TableCell>{data.info.meter_start}</TableCell>
                           <TableCell>{formatToTaiwanTime(data.info.start_time)}</TableCell>
                        </TableRow>
                        :
                        <TableRow>
                           <TableCell colSpan={6} >無資料</TableCell>
                        </TableRow>
                     }
                  </TableBody>
               </Table>
            </TableContainer>
            <Box display={'flex'} alignItems={'center'} color={'darkbutton.light'} >
               <PowerIcon fontSize="small" />
               <Space />
               <Typography variant="subtitle2" py={0.5} >
                  充電紀錄
               </Typography>
            </Box>
            <TableContainer component={Paper} sx={{ maxHeight: '45vh', mb: 0.5 }} >
               {data ?
                  <Table stickyHeader >
                     <TableHead>
                        <TableRow
                           sx={{
                              '& .MuiTableCell-root': {
                                 color: theme.palette.mode === 'dark' ? 'primary.main' : 'secondary.main',
                                 bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main' : 'rgba(230,235,237,1)'
                              }
                           }}
                        >
                           <TableCell>充電功率</TableCell>
                           <TableCell>累積充電量</TableCell>
                           <TableCell>累積費用</TableCell>
                           <TableCell>電表瓦時</TableCell>
                           <TableCell>累積充電時間</TableCell>
                           <TableCell>時間電價</TableCell>
                           <TableCell>電價時段名稱</TableCell>
                           <TableCell>
                              最後更新時間
                              <TableSortLabel
                                 active={true}
                                 direction={order}
                                 onClick={() => handleChangeSort()}
                              />
                           </TableCell>
                        </TableRow>
                     </TableHead>
                     <TableBody>
                        {data.data.map((item) => (
                           <TableRow key={item.record_time} hover >
                              <TableCell>{item.charging_power}</TableCell>
                              <TableCell>{item.charged_energy}</TableCell>
                              <TableCell>{item.charge_fee}</TableCell>
                              <TableCell>{item.meter_value}</TableCell>
                              <TableCell>{item.elpsed_time}</TableCell>
                              <TableCell>{item.tou_price}</TableCell>
                              <TableCell>{item.tou_name}</TableCell>
                              <TableCell>
                                 {formatToTaiwanTime(item.last_update)}
                              </TableCell>
                           </TableRow>
                        ))}
                     </TableBody>
                  </Table>
                  :
                  <Table>
                     <TableHead>
                        <TableRow
                           sx={{
                              '& .MuiTableCell-root': {
                                 color: theme.palette.mode === 'dark' ? 'primary.main' : 'secondary.main',
                                 bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main' : 'rgba(230,235,237,1)'
                              }
                           }}
                        >
                           <TableCell>充電功率</TableCell>
                           <TableCell>累積充電量</TableCell>
                           <TableCell>累積費用</TableCell>
                           <TableCell>電表瓦時</TableCell>
                           <TableCell>累積充電時間</TableCell>
                           <TableCell>時間電價</TableCell>
                           <TableCell>電價時段名稱</TableCell>
                           <TableCell>最後更新時間</TableCell>
                        </TableRow>
                     </TableHead>
                     <TableBody>
                        <TableRow>
                           <TableCell colSpan={8} >無資料</TableCell>
                        </TableRow>
                     </TableBody>
                  </Table>
               }
            </TableContainer>
         </DialogContent>
      </Dialog>
   );
}