import { useState, useEffect } from "react";
import {
   Stack, Box, Typography, TextField, Button, CardActions, IconButton,
   Dialog, DialogTitle, DialogActions, useTheme, Card, CardContent, CardActionArea,
} from "@mui/material";
import { apiGet, apiPut } from "../../../public_functions/ApiFunctions";
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useAlert } from "../../../public_components/AlertContext";
import { useMessage } from "../../../public_components/MessageContext";
import { getCurrentTime } from "../../../public_functions/CurrentTime";
import { StatusData } from "../../../interfaces";
import { useOutletContext } from "react-router-dom";
import { useKeyboard } from "../../../public_components/KeyBoardContext";

interface EditPower {
   SMP: number | string;
   CMP: number | string;
}

export default function MonitorPageGeneralSetting() {
   const [onMinPowerEdit, setOnMinPowerEdit] = useState<boolean>(false);
   const [onMaxPowerEdit, setOnMaxPowerEdit] = useState<boolean>(false);
   const [open, setOpen] = useState<boolean>(false);
   const [siteMaxPower, setSiteMaxPower] = useState<number>(0);
   const [chargerMinPower, setChargerMinPower] = useState<number>(0);
   const [editPower, setEditPower] = useState<EditPower>({
      SMP: 0,
      CMP: 0
   });
   const { showAlert, showError } = useAlert();
   const { addMessage } = useMessage();
   const [twigger, setTwigger] = useState<number>(0);
   const theme = useTheme();
   const statusData: StatusData[] | null = useOutletContext();
   const { openKeyboard, inputValue } = useKeyboard();

   const allChargingPower = statusData ? statusData.reduce((accumulator, currentItem) => {
      return accumulator + currentItem.transaction_info.c1.charging_power + currentItem.transaction_info.c2.charging_power
   }, 0) : 0

   useEffect(() => {
      const getGeneral = async () => {
         const url = 'administration/general';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setSiteMaxPower(json.SiteMaxPower);
            setChargerMinPower(json.ChargerMinPower);
         }
      };
      getGeneral();
   }, [twigger]);

   useEffect(() => {
      setEditPower({
         SMP: siteMaxPower,
         CMP: chargerMinPower
      })
   }, [siteMaxPower, onMaxPowerEdit, onMinPowerEdit]);

   const handleGeneralChange = (value: any, name: string) => {
      if (name === 'SMP' && value >= 0) {
         setEditPower((prev: EditPower) => {
            return {
               ...prev,
               SMP: value
            }
         })
      }
      if (name === 'CMP' && value >= 0) {
         setEditPower((prev: EditPower) => {
            return {
               ...prev,
               CMP: value
            }
         })
      }
   };

   const handleEditSave = () => {
      if (editPower.SMP !== '' && editPower.CMP !== '') {
         setOpen(true);
      } else {
         showError('資料不能為空');
      }
   };

   const handleDialogClose = () => {
      setOpen(false);
   };

   const handleSubmit = () => {
      const putGeneralData = async () => {
         const body = {
            SiteMaxPower: editPower.SMP,
            ChargerMinPower: editPower.CMP
         };
         console.log(body);
         const url = 'administration/general';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               setTwigger(prev => prev + 1);
               showAlert('設定成功!');
               addMessage(`${getCurrentTime()}修改了需量設定`);
            } else {
               showError('設定失敗!');
            }
         }
      };
      putGeneralData();
      handleDialogClose();
      setOnMaxPowerEdit(false);
      setOnMinPowerEdit(false);
   };

   return (
      <Stack direction={'row'} spacing={2} sx={{ width: '100%', height: '100%' }}>
         <Card
            sx={{
               width: '33%',
               height: '100%',
               borderRadius: '10px',
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(70,70,70,0.3)' : 'rgba(255,255,255,0.8)',
               backdropFilter: 'blur(10px)',
               boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)': '0 3px 5px 2px rgba(155, 155, 155, .3)',
            }}
         >
            <CardContent sx={{ height: '75%' }}>
               <Typography variant="subtitle2" color={'darkbutton.light'}>
                  場最大需量:
               </Typography>
               {onMaxPowerEdit ?
                  <Box sx={{ pt: 4, display: 'flex', alignItems: 'end' }}>
                     <TextField
                        type="number"
                        variant="standard"
                        name="SMP"
                        value={editPower.SMP}
                        onChange={(e) => handleGeneralChange(e.target.value, e.target.name)}
                        sx={{
                           width: 110
                        }}
                        onClick={() => {
                           if (openKeyboard) {
                              handleGeneralChange(inputValue, 'SMP')
                           }
                        }}
                     />
                     <Typography>
                        KW
                     </Typography>
                  </Box>
                  :
                  <Box sx={{ pt: 4, display: 'flex', alignItems: 'end' }}>
                     <Typography variant="h4" pr={3} >
                        {siteMaxPower}
                     </Typography>
                     <Typography>
                        KW
                     </Typography>
                  </Box>
               }
            </CardContent>
            <CardActions>
               {onMaxPowerEdit ?
                  <>
                     <Button
                        size="small"
                        color="success"
                        onClick={handleEditSave}
                        startIcon={<SaveOutlinedIcon />}
                     >
                        儲存
                     </Button>
                     <Button
                        size="small"
                        color="error"
                        onClick={() => setOnMaxPowerEdit(false)}
                        startIcon={<CloseRoundedIcon />}
                     >
                        取消
                     </Button>
                  </>
                  :
                  <Button size="small" onClick={() => setOnMaxPowerEdit(true)}>修改</Button>
               }

            </CardActions>
         </Card>
         <Card
            sx={{
               width: '33%',
               height: '100%',
               borderRadius: '10px',
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(70,70,70,0.3)' : 'rgba(255,255,255,0.8)',
               backdropFilter: 'blur(10px)',
               boxShadow: theme.palette.mode === 'dark' ? '1px 3px 5px 2px rgba(0, 0, 0, .3)': '1px 3px 5px 2px rgba(155, 155, 155, .3)',
            }}
         >
            <CardContent sx={{ height: '75%' }}>
               <Typography variant="subtitle2" color={'darkbutton.light'}>
                  充電樁最低瓦數:
               </Typography>
               {onMinPowerEdit ?
                  <Box sx={{ pt: 4, display: 'flex', alignItems: 'end' }}>
                     <TextField
                        type="number"
                        size="small"
                        variant="standard"
                        name="CMP"
                        value={editPower.CMP}
                        onChange={(e) => handleGeneralChange(e.target.value, e.target.name)}
                        sx={{
                           width: 110
                        }}
                        onClick={() => {
                           if (openKeyboard) {
                              handleGeneralChange(inputValue, 'CMP')
                           }
                        }}
                     />
                     <Typography>
                        KW
                     </Typography>
                  </Box>
                  :
                  <Box sx={{ pt: 4, display: 'flex', alignItems: 'end' }}>
                     <Typography variant="h4" pr={3} >
                        {chargerMinPower}
                     </Typography>
                     <Typography>
                        KW
                     </Typography>
                  </Box>
               }
            </CardContent>
            <CardActions>
               {onMinPowerEdit ?
                  <>
                     <Button
                        size="small"
                        color="success"
                        onClick={handleEditSave}
                        startIcon={<SaveOutlinedIcon />}
                     >
                        儲存
                     </Button>
                     <Button
                        size="small"
                        color="error"
                        onClick={() => setOnMinPowerEdit(false)}
                        startIcon={<CloseRoundedIcon />}
                     >
                        取消
                     </Button>
                  </>
                  :
                  <Button size="small" onClick={() => setOnMinPowerEdit(true)}>修改</Button>
               }

            </CardActions>
         </Card>
         <Card
            sx={{
               width: '33%',
               height: '100%',
               borderRadius: '10px',
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(70,70,70,0.3)' : 'rgba(255,255,255,0.8)',
               backdropFilter: 'blur(10px)',
               boxShadow: theme.palette.mode === 'dark' ? '1px 3px 5px 2px rgba(0, 0, 0, .3)': '1px 3px 5px 2px rgba(155, 155, 155, .3)',
            }}
         >
            <CardContent sx={{ height: '75%' }}>
               <Typography variant="subtitle2" color={'darkbutton.light'}>
                  當前場使用電量:
               </Typography>
               <Box sx={{ pt: 4, display: 'flex', alignItems: 'end' }}>
                  <Typography variant="h4" pr={3} >
                     {allChargingPower}
                  </Typography>
                  <Typography>
                     KW
                  </Typography>
               </Box>
            </CardContent>
         </Card>
         <Dialog open={open} onClose={handleDialogClose} >
            <DialogTitle>確定要變更設定?</DialogTitle>
            <DialogActions>
               <Button onClick={() => handleSubmit()} >確認</Button>
               <Button onClick={handleDialogClose} color="error" >取消</Button>
            </DialogActions>
         </Dialog>
      </Stack>
   );
};
