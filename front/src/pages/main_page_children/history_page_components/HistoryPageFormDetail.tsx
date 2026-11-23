import { Dialog, DialogTitle, DialogContent, Slide,
   Box, DialogContentText, DialogActions, Button, Typography } from "@mui/material";
import { TransitionProps } from '@mui/material/transitions';
import { forwardRef } from "react";
import { AuditLog } from "../../../interfaces";
import { formatToTaiwanTime } from "../../../public_functions/FormatToTaiwanTime";

interface HistoryPageFormDetailProps {
   open: boolean;
   data: AuditLog | undefined;
   handleClose: () => void;
}

const Transition = forwardRef(function Transition(
   props: TransitionProps & {
      children: React.ReactElement<any, any>;
   },
   ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

const auditLogList = [
   { name: 'AdminAC', label: '操作員員帳號' },
   { name: 'Permission', label: '權限' },
   { name: 'Account', label: '帳號' },
   { name: 'Password', label: '密碼', format: (value: any) => value ? value : '無' },
   { name: 'CardId', label: '卡片ID' },
   { name: 'Balance', label: '餘額' },
   { name: 'Name', label: '姓名' },
   { name: 'LineUid', label: 'Line UID', format: (value: any) => value ? '已綁定' : '未綁定' },
   { name: 'Email', label: '電子郵件', format: (value: any) => value ? value : '無' },
   { name: 'Phone', label: '手機號碼', format: (value: any) => value ? value : '無' },
   { name: 'Address', label: '地址', format: (value: any) => value ? value : '無' },
   { name: 'Note', label: '備註', format: (value: any) => value ? value : '無' },
   { name: 'Deactive', label: '停用' },
   { name: 'PricingRate', label: '費率' },
   { name: 'Paid', label: '儲值金額', format: (value: any) => value ? value : 0 },
   { name: 'LastUpdate', label: '操作時間', format: (value: any) => formatToTaiwanTime(value) },
];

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

export default function HistoryPageFormDetail ({ data, open, handleClose }: HistoryPageFormDetailProps ) {

   return (
      <Dialog
        fullWidth
        maxWidth={'sm'}
        open={open}
        TransitionComponent={Transition}
        onClose={handleClose}
      >
         {data ?
            <>
               <DialogTitle>{formatToChinese(data.EventName)}</DialogTitle>
               <DialogContent>
                  {auditLogList.map((item) => (
                     item.format ?
                     <Box display={'flex'} key={item.name} pb={1} >
                        <DialogContentText width={120} >{item.label}:</DialogContentText>
                        <Typography>{item.format(data[item.name])}</Typography>
                     </Box>
                     :
                     <Box display={'flex'} key={item.name} pb={1} >
                        <DialogContentText width={120} >{item.label}:</DialogContentText>
                        <Typography>{data[item.name]}</Typography>
                     </Box>
                  ))}
               </DialogContent>
            </>
            :
            <></>
         }
      </Dialog>
   );
}