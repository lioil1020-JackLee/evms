import {
   Dialog, DialogTitle, DialogContent, DialogContentText,
   TextField, Typography, DialogActions, Button, Slide, Box,
   FormControl, InputLabel, Select, MenuItem, Autocomplete, IconButton
} from "@mui/material";
import { TransitionProps } from '@mui/material/transitions';
import { forwardRef, useEffect, useState } from "react";
import { apiGet, apiPut, apiDelete } from "../../../../public_functions/ApiFunctions";
import { ChargerDetail } from "../../../../interfaces";
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import { useAlert } from "../../../../public_components/AlertContext";
import { formatToTaiwanTime } from "../../../../public_functions/FormatToTaiwanTime";
import { useData } from "../../../../public_components/ChargerContext";
import { useFloorList } from "../../../../public_components/FloorListContext";
import { useKeyboard } from "../../../../public_components/KeyBoardContext";
import KeyboardAltOutlinedIcon from '@mui/icons-material/KeyboardAltOutlined';

interface ChargerDetailInfoProps {
   open: boolean;
   ChargerId: string;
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

const chargerDetailList = [
   { name: 'Alias', label: '名稱', editable: true },
   { name: 'ChargerId', label: 'ID', editable: false },
   { name: 'IP', label: 'IP', editable: false },
   { name: 'Manufactor', label: '製造商', editable: false },
   { name: 'Model', label: '模組', editable: false },
   { name: 'SerialNumber', label: '序號', editable: false },
   { name: 'Connectors', label: '槍數', editable: false },
   { name: 'RatedPower', label: '額定功率', editable: true },
   { name: 'FirmwareVersion', label: '韌體版本', editable: false },
   { name: 'Exclusive', label: '綁定', editable: true },
] as const;

function formatMode(content: string) {
   const modes = content.split(':');
   const mode = modes[0];
   if (mode === 'power') {
      return '電量計費'
   }
   if (mode === 'time') {
      return '時間計費'
   }
   if (mode === 'once') {
      return '單次計費'
   }
   return '';
};

function formatModeValue(content: string) {
   const modes = content.split(':');
   const value = modes[1];
   if (value === 'tou') {
      return '時間電價'
   } else {
      return value
   }
};

function formatModeReverse(mode: string, value: string) {
   if (mode === 'power') {
      if (value === '時間電價') {
         return 'power:tou';
      } else {
         return 'power:' + value;
      }
   } else {
      return `${mode}:${value}`
   }
};

export default function ChargerDetailInfo({
   ChargerId, open, handleClose }: ChargerDetailInfoProps) {
   const [detailData, setDetailData] = useState<ChargerDetail | undefined>(undefined);
   const [isEdit, setIsEdit] = useState<boolean>(false);
   const [twigger, setTwigger] = useState<number>(0);
   const [modeType, setModeType] = useState<string>('');
   const [modeValue, setModeValue] = useState<string>('');
   const [error, setError] = useState<boolean>(false);
   const { refreshChargerData } = useData();
   const { showAlert } = useAlert();
   const { floorListApi, refreshFloorList } = useFloorList();
   const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
   const { openKeyboard, inputValue, toggleKeyboard } = useKeyboard();

   const options = modeType === 'power' ? ['時間電價'] : [];

   useEffect(() => {
      const getChargerDetail = async () => {
         const url = 'administration/charger/' + ChargerId;
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         setDetailData(json);
      }
      if (open) {
         getChargerDetail();
      } else {
         setIsEdit(false);
         setError(false)
      }
   }, [open, twigger]);

   useEffect(() => {
      if (detailData !== undefined) {
         setModeType(detailData.Mode.split(':')[0]);
         setModeValue(formatModeValue(detailData.Mode))
      }
   }, [isEdit]);

   const handleRefresh = () => {
      setTwigger(prev => prev + 1);
   };

   const handleOnEdit = () => {
      setIsEdit(true);
   };

   const handleCloseEdit = () => {
      setIsEdit(false);
      handleRefresh();
      setError(false);
   };

   const handleDataChange = (value: string, name: string) => {
      setDetailData((prev: ChargerDetail | undefined) => {
         if (!prev) {
            return
         }
         return {
            ...prev,
            [name]: value
         };
      })
   };

   const handleModeChange = (value: string) => {
      setModeType(value);
      setModeValue('');
   };

   const handleSave = () => {
      const putCharger = async () => {
         const mode = formatModeReverse(modeType, modeValue);
         const body = {
            ChargerId: detailData?.ChargerId,
            RatedPower: detailData?.RatedPower,
            Alias: detailData?.Alias,
            Exclusive: detailData?.Exclusive,
            Mode: mode,
            IsConnected: detailData?.IsConnected
         };
         const url = 'administration/charger';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               handleCloseEdit();
               showAlert('資料儲存成功');
               refreshChargerData();
            }
         }
      };
      if (!isNaN(Number(modeValue)) || modeValue === '時間電價') {
         putCharger();
      } else {
         setError(true);
      }
   };

   const handleDeleteCharger = () => {
      const deleteCharger = async () => {
         const url = 'administration/charger/' + ChargerId;
         const token = localStorage.getItem('token');
         const json = await apiDelete(url, token);
         if (json) {
            if (json.result === 'ok') {
               showAlert(`${ChargerId}刪除成功!`);
               refreshChargerData();
            }
         }
      };
      const deleteSvgCharger = async () => {
         const newList = floorListApi ?
            floorListApi.map((page) => {
               return {
                  ...page,
                  Svg: {
                     ...page.Svg,
                     singlePlugEV: page.Svg.singlePlugEV.filter(item => item.chargerId !== ChargerId),
                     twoPlugEV: page.Svg.twoPlugEV.filter(item => item.chargerId !== ChargerId)
                  }
               }
            })
            : []
         const body = {
            Data: newList
         };
         const url = 'administration/floor';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               refreshFloorList();
            }
         }
      };
      deleteCharger();
      deleteSvgCharger();
      setOpenDeleteDialog(false);
      handleClose();
   };

   return (
      <>
         <Dialog
            fullWidth
            maxWidth={'sm'}
            open={open}
            TransitionComponent={Transition}
            onClose={handleClose}
         >
            <DialogTitle sx={{ position: 'relative' }}>
               充電樁詳細資料
               {localStorage.getItem('userName') === 'admin' &&
                  <Button
                     variant="outlined"
                     sx={{ position: 'absolute', right: '10px', top: '15px' }}
                     color="error"
                     size="small"
                     onClick={() => setOpenDeleteDialog(true)}
                  >
                     刪除此充電樁
                  </Button>
               }
            </DialogTitle>
            <DialogContent onDoubleClick={handleOnEdit} >
               {chargerDetailList.map((item) => (
                  <Box key={item.name} display={'flex'} alignItems={'center'} >
                     <DialogContentText variant="h6" minWidth={100} >{item.label}:</DialogContentText>
                     {detailData ?
                        isEdit && item.editable ?
                           <TextField
                              type={item.name === 'RatedPower' ? 'number' : 'text'}
                              autoComplete="off"
                              value={detailData[item.name] ? detailData[item.name] : ''}
                              size="small"
                              sx={{
                                 width: '100%',
                                 bgcolor: 'darkbutton.dark'
                              }}
                              onChange={(e) => handleDataChange(e.target.value, item.name)}
                              onClick={() => {
                                 if (openKeyboard) {
                                    handleDataChange(inputValue, item.name)
                                 }
                              }}
                           />
                           :
                           <Typography pl={1} >{detailData[item.name]}</Typography>
                        :
                        <></>
                     }
                  </Box>
               ))}
               <Box display={'flex'} alignItems={'center'} mt={2} >
                  <DialogContentText variant="h6" >計費模式:</DialogContentText>
                  {isEdit ?
                     <>
                        <Box sx={{ minWidth: 120 }}>
                           <FormControl fullWidth size="small" >
                              <InputLabel>計費方式</InputLabel>
                              <Select
                                 value={modeType}
                                 label="計費方式"
                                 onChange={(e) => handleModeChange(e.target.value)}
                              >
                                 <MenuItem value={'power'}>電量計費</MenuItem>
                                 <MenuItem value={'time'}>時間計費</MenuItem>
                                 <MenuItem value={'once'}>單次計費</MenuItem>
                              </Select>
                           </FormControl>
                        </Box>
                        <Autocomplete
                           freeSolo
                           sx={{ width: 150 }}
                           size="small"
                           disableClearable
                           options={options}
                           value={modeValue}
                           onChange={(_, newValue) =>
                              setModeValue(newValue)
                           }
                           renderInput={(params) => (
                              <TextField
                                 {...params}
                                 error={error}
                                 label="電價"
                                 variant="outlined"
                                 onChange={(e) => {
                                    const inputValue = e.target.value;
                                    setModeValue(inputValue);
                                    setError(false);
                                 }}
                                 onClick={() => {
                                    if (openKeyboard) {
                                       setModeValue(inputValue)
                                       setError(false)
                                    }
                                 }}
                              />
                           )}
                        />
                     </>
                     :
                     <>
                        <Typography pl={1} >
                           {detailData ? formatMode(detailData.Mode) : ''}:
                        </Typography>
                        <Typography pl={1} color={'primary.main'} >
                           {detailData ? formatModeValue(detailData.Mode) : ''}
                        </Typography>
                     </>
                  }
               </Box>
            </DialogContent>
            <DialogContent>
               <Typography textAlign={'right'} color={'darkbutton.light'} >
                  最後更新時間: {formatToTaiwanTime(detailData ? detailData.LastUpdate : 0)}
               </Typography>
            </DialogContent>
            {isEdit ?
               <DialogActions>
                  <IconButton onClick={toggleKeyboard}><KeyboardAltOutlinedIcon /></IconButton>
                  <Button onClick={handleSave} color="success" startIcon={<SaveOutlinedIcon />} >
                     儲存
                  </Button>
                  <Button onClick={handleCloseEdit} color="error" startIcon={<CloseOutlinedIcon />} >
                     取消
                  </Button>
               </DialogActions>
               :
               <DialogActions>
                  <Button onClick={handleOnEdit} startIcon={<EditOutlinedIcon />} >
                     編輯
                  </Button>
                  <Button onClick={handleClose} color="error" startIcon={<CloseOutlinedIcon />} >
                     關閉
                  </Button>
               </DialogActions>
            }
         </Dialog>
         <Dialog open={openDeleteDialog} onClose={() => setOpenDeleteDialog(false)} >
            <DialogTitle>確定要刪除此充電樁?</DialogTitle>
            <DialogActions>
               <Button onClick={() => handleDeleteCharger()} >確認</Button>
               <Button onClick={() => setOpenDeleteDialog(false)} color="error" >取消</Button>
            </DialogActions>
         </Dialog>
      </>

   );
}
