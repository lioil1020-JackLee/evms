import {
   Paper, Stack, Box, Grid, useMediaQuery, useTheme,
   CardActionArea, List, ListItem, ListItemText, ListItemButton,
   Typography, IconButton, TextField, Button, Card
} from "@mui/material";
import TouPageChart from "./tou_page_components/TouPageChart";
import React, { useEffect, useState } from "react";
import { SummerDate, TouData, TimePeriod } from "../../interfaces";
import { apiDelete, apiGet, apiPost, apiPut } from "../../public_functions/ApiFunctions";
import SourceOutlinedIcon from '@mui/icons-material/SourceOutlined';
import AddIcon from '@mui/icons-material/Add';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import { useAlert } from "../../public_components/AlertContext";
import TouPageSaveNewFileDialog from "./tou_page_components/TouPageSaveNewFileDialog";
import TouPageFileDeleteButton from "./tou_page_components/TouPageFileDeleteButton";
import PlayCircleFilledWhiteOutlinedIcon from '@mui/icons-material/PlayCircleFilledWhiteOutlined';
import TouPageSummerDateSetting from "./tou_page_components/TouPageSummerDateSetting";
import TouPageTouDialog from "./tou_page_components/TouPageTouDialog";
import TouPageRunThisDialog from "./tou_page_components/TouPageRunThisDialog";
import { useKeyboard } from "../../public_components/KeyBoardContext";
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';

interface TouList {
   name: string;
   time: string;
   day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU';
}

const touList: TouList[] = [
   { name: '夏季平日', time: '5/8-9/5', day: 'SN' },
   { name: '非夏季平日', time: '夏季以外的時間', day: 'NN' },
   { name: '夏季週六', time: '5/8-9/5', day: 'SSA' },
   { name: '非夏季周六', time: '夏季以外的時間', day: 'NSA' },
   { name: '夏季週日', time: '5/8-9/5', day: 'SSU' },
   { name: '非夏季週日', time: '夏季以外的時間', day: 'NSU' },
];

const paperHeight: string = '78vh';

const touDataRoot = (price: number) => {
   return {
      summer: {
         normal_day: [
            {
               end: 2400,
               name: '統一電價',
               price: price,
               start: 0
            },
         ],
         saturday: [
            {
               end: 2400,
               name: '統一電價',
               price: price,
               start: 0
            },
         ],
         sunday: [
            {
               end: 2400,
               name: '統一電價',
               price: price,
               start: 0
            },
         ]
      },
      non_summer: {
         normal_day: [
            {
               end: 2400,
               name: '統一電價',
               price: price,
               start: 0
            },
         ],
         saturday: [
            {
               end: 2400,
               name: '統一電價',
               price: price,
               start: 0
            },
         ],
         sunday: [
            {
               end: 2400,
               name: '統一電價',
               price: price,
               start: 0
            },
         ]
      }
   };
}

function updatePrices(obj: any, x: number): any {

   if (obj === null || typeof obj !== 'object') {
      return obj;
   }

   if (Array.isArray(obj)) {
      return obj.map(item => updatePrices(item, x));
   }

   return Object.fromEntries(
      Object.entries(obj).map(([key, value]) => {
         if (key === 'price') {
            const newValue = parseFloat((value as number + x).toFixed(2));
            if (newValue < 0) {
               return [key, 0];
            } else {
               return [key, newValue]
            }
         }
         return [key, updatePrices(value, x)];
      })
   );
}

export default function TouPage() {
   const [touDataList, setTouDataList] = useState<string[] | undefined>(undefined);
   const [touData, setTouData] = useState<TouData | undefined>(undefined);
   const [touDataEdit, setTouDataEdit] = useState<TouData | undefined>(undefined);
   const [twigger, setTwigger] = useState<number>(0);
   const [twigger2, setTwigger2] = useState<number>(0);
   const [currentFile, setCurrentFile] = useState<string>('');
   const [nowUsedFile, setNowUsedFile] = useState<string>('');
   const [onePrice, setOnePrice] = useState<number | string>('');
   const [upDownPrice, setUpDownPrice] = useState<number | string>('');
   const [newNameDialogOpen, setNewNameDialogOpen] = useState<boolean>(false);
   const [onEditName, setOnEditName] = useState<boolean>(false);
   const [editName, setEditName] = useState<string>('');
   const [oldName, setOldName] = useState<string>('');
   const [renameError, setRenameError] = useState<boolean>(false);
   const [touDialogOpen, setTouDialogOpen] = useState<boolean>(false);
   const [selectedDay, setSelectedDay] = useState<'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | ''>('');
   const [runThisDialog, setRunThisDialog] = useState<boolean>(false);
   const [nowClickFile, setNowClickFile] = useState<string>('');
   const { showAlert } = useAlert();
   const { openKeyboard, inputValue } = useKeyboard();

   ///初始化設定
   useEffect(() => {
      const getTouDataList = async () => {
         const url = 'administration/tou';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setTouDataList(json);
         }
      };
      const getTouSet = async () => {
         const url = 'administration/touSet';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setCurrentFile(json.Tou);
            setNowUsedFile(json.Tou);
         }
      };
      getTouDataList();
      if (!currentFile) {
         getTouSet();
      }
   }, [twigger]);

   ///出現list時，讀取touData
   useEffect(() => {
      const getTouData = async () => {
         const url = 'administration/tou/' + currentFile;
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         setTouData(json);
         setTouDataEdit(json);
      };
      if (currentFile) {
         getTouData();
      }
   }, [currentFile, twigger2])

   const handleReset = () => {
      setTouDataEdit(touData);
   };

   const handleRefreshList = () => {
      setTwigger(prev => prev + 1);
   };

   const handleRefreshData = () => {
      setTwigger2(prev => prev + 1);
   };

   const handleSelectFile = (file: string) => {
      setCurrentFile(file);
   };

   const handleBackToNowUsedFile = () => {
      setCurrentFile(nowUsedFile);
   };

   const handleAddFile = () => {
      const newData = { ...touDataEdit, profile_name: `新檔案`, data: touDataRoot(1) };
      const postNewFile = async () => {
         const url = 'administration/tou';
         const token = localStorage.getItem('token');
         const json = await apiPost(url, token, newData);
         if (json.result === 'ok') {
            handleRefreshList();
         }
      };
      postNewFile();
   };

   const handlePriceChange = (value: string, name: string) => {
      if (name === 'onePrice') {
         if (parseFloat(value) >= 0) {
            setOnePrice(parseFloat(value));
         } else {
            setOnePrice('')
         }
      }
      if (name === 'upDownPrice') {
         setUpDownPrice(parseFloat(value));
      }
   };

   const handleQuickPriceSetting = () => {
      if (typeof onePrice === 'number') {
         const newData = touDataRoot(onePrice);
         setTouDataEdit((prevData: TouData | undefined) => {
            if (!prevData) return undefined;
            return {
               ...prevData,
               data: newData
            };
         });
      }
   };

   const handleUpDownPrice = () => {
      if (typeof upDownPrice === 'number') {
         const newData = updatePrices(touDataEdit, upDownPrice);
         setTouDataEdit(newData);
      }
   };

   const handleDataSave = () => {
      const putTouData = async () => {
         const url = 'administration/tou';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, touDataEdit);
         console.log(json.result);
         if (json.result === 'ok') {
            showAlert(`檔案儲存成功!`);
            handleRefreshData();
         }
      };
      putTouData();
   };

   const handleEditNewName = () => {
      setNewNameDialogOpen(true);
   };

   const handleNewNameDialogClose = () => {
      setNewNameDialogOpen(false);
   };

   const handleSaveNewFile = (name: string) => {
      const newData = { ...touDataEdit, profile_name: name };
      const postNewFile = async () => {
         const url = 'administration/tou';
         const token = localStorage.getItem('token');
         const json = await apiPost(url, token, newData);
         if (json.result === 'ok') {
            handleRefreshList();
            showAlert(`${name}檔案已儲存!`)
         }
      };
      postNewFile();
   };

   const handleUseThisFile = () => {
      const body = {
         Tou: currentFile
      }
      const postTouSet = async () => {
         const url = 'administration/touSet';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json.result === 'ok') {
            setNowUsedFile(currentFile);
            showAlert(`${currentFile}檔案套用成功!`);
         }
      };
      postTouSet();
   };

   const handleStartEditName = (name: string) => {
      setOldName(name);
      setOnEditName(true);
      setEditName(name);
   };

   const handleSetNewName = (value: string) => {
      setRenameError(false);
      setEditName(value)
   };

   const handleCloseEditName = () => {
      setOnEditName(false);
      setEditName('');
      setOldName('');
      setRenameError(false);
   };

   const handleRename = (item: string) => {

      const token = localStorage.getItem('token');

      const getRenameData = async () => {
         const url = 'administration/tou/' + item;
         const json = await apiGet(url, token);
         if (json) {
            deleteTou(json);
         }
      };

      const deleteTou = async (data: any) => {
         const url = 'administration/tou/' + item;
         const json = await apiDelete(url, token);
         if (json.result === 'ok') {
            postNewFile(data)
         }
      };

      const postNewFile = async (data: any) => {
         const newData = { ...data, profile_name: editName };
         const url = 'administration/tou';
         const json = await apiPost(url, token, newData);
         if (json) {
            if (json.result === 'ok') {
               handleRefreshList();
               handleCloseEditName();
               if (oldName === currentFile) {
                  setCurrentFile(editName);
               }
            }
         }
      };

      const isRepeat = touDataList ? touDataList.filter(item => item === editName).length > 0 : false

      if (!isRepeat) {
         getRenameData();
      } else {
         if (editName === oldName) {
            handleCloseEditName();
         } else {
            setRenameError(true);
         }
      }

   };

   const handleSetSummerDate = (date: SummerDate) => {
      setTouDataEdit((prevData: TouData | undefined) => {
         if (!prevData) return undefined;
         return {
            ...prevData,
            summer_date: date
         };
      });
   };

   const handleOpenTouDialog = (item: TouList) => {
      setTouDialogOpen(true);
      setSelectedDay(item.day);
   };

   const handleCloseTouDialog = (event: any, reason?: string) => {
      if (reason !== 'backdropClick') {
         setTouDialogOpen(false);
         setSelectedDay('');
      }
   };

   const handleEditPerTouData = (
      perData: TimePeriod[], day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | ''
   ) => {
      const dayPathMap: Record<
         string, ['summer' | 'non_summer', 'saturday' | 'normal_day' | 'sunday']
      > = {
         'SSA': ['summer', 'saturday'],
         'SN': ['summer', 'normal_day'],
         'SSU': ['summer', 'sunday'],
         'NSA': ['non_summer', 'saturday'],
         'NN': ['non_summer', 'normal_day'],
         'NSU': ['non_summer', 'sunday'],
      };

      const [season, dayType] = dayPathMap[day];

      setTouDataEdit((prevData: TouData | undefined) => {
         if (!prevData || !prevData.data || !prevData.data[season]) {
            return prevData;
         }

         return {
            ...prevData,
            data: {
               ...prevData.data,
               [season]: {
                  ...prevData.data[season],
                  [dayType]: perData,
               },
            },
         };
      });
   };

   const handleGetPerData = (day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | '') => {
      const dayPathMap: Record<
         string, ['summer' | 'non_summer', 'saturday' | 'normal_day' | 'sunday']
      > = {
         'SSA': ['summer', 'saturday'],
         'SN': ['summer', 'normal_day'],
         'SSU': ['summer', 'sunday'],
         'NSA': ['non_summer', 'saturday'],
         'NN': ['non_summer', 'normal_day'],
         'NSU': ['non_summer', 'sunday'],
      };
      const [season, dayType] = dayPathMap[day];
      return touDataEdit?.data[season][dayType]
   }


   const theme = useTheme();
   const isSmallScreen = useMediaQuery(theme.breakpoints.down('md'));

   const handleDragStart = (
      e: React.DragEvent<HTMLButtonElement | HTMLAnchorElement>,
      day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | ''
   ) => {
      e.dataTransfer.setData('text/plain', day);
   };

   const handleDrop = (
      e: React.DragEvent<HTMLDivElement>,
      dropDay: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | ''
   ) => {
      e.preventDefault();
      const dragDay = e.dataTransfer.getData('text') as 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | '';
      if (dragDay === dropDay) return;
      const dragData = handleGetPerData(dragDay);
      if (dragData) {
         handleEditPerTouData(dragData, dropDay);
      }
   };

   const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
   };

   const handleOpenRunThisDialog = (file: string) => {
      setNowClickFile(file);
      setRunThisDialog(true);
   };

   const handleCloseRunThisDialog = () => {
      setRunThisDialog(false);
   };

   const handleSetNowUseFile = (file: string) => {
      setNowUsedFile(file);
   };

   return (
      <Stack direction={isSmallScreen ? 'column' : 'row'} spacing={3} >
         {/*-----左邊工作欄-----*/}
         <Box
            component={Paper}
            elevation={5}
            sx={{
               width: isSmallScreen ? '100%' : '22%',
               height: paperHeight,
               p: 2,
               overflowY: 'auto',
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : '',
               backdropFilter: 'blur(20px)',
               boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
            }}
         >
            {/*-----檔案列表-----*/}
            <Box display={'flex'} alignItems={'center'} mb={1} color="darkbutton.light" >
               <SourceOutlinedIcon fontSize="small" />
               <Typography ml={1} >
                  檔案列表
               </Typography>
            </Box>
            <List
               sx={{
                  bgcolor: 'darkbutton.dark',
                  border: 1,
                  borderColor: 'divider',
                  mb: 2,
                  height: '21.5vh',
                  overflow: 'auto',
                  zIndex: 1,
               }}
               disablePadding
            >
               {touDataList ?
                  touDataList.map((item) => (
                     <ListItem key={item} disablePadding sx={{ pl: 1 }} >
                        <IconButton
                           onClick={() => handleOpenRunThisDialog(item)}
                           sx={{
                              color: item === nowUsedFile ? 'success.main' : 'darkbutton.light'
                           }}
                        >
                           <PlayCircleFilledWhiteOutlinedIcon
                              fontSize="small"
                           />
                        </IconButton>
                        {onEditName && item === oldName ?
                           <TextField
                              sx={{ width: 245, mt: 0.5 }}
                              autoFocus
                              autoComplete="off"
                              helperText={renameError ? '名稱重複' : ''}
                              size="small"
                              value={editName}
                              onChange={(e) => handleSetNewName(e.target.value)}
                              onClick={() => {
                                 if (openKeyboard) {
                                    handleSetNewName(inputValue);
                                 }
                              }}
                           />
                           :
                           <ListItemButton onClick={() => handleSelectFile(item)} >
                              <ListItemText sx={{ color: item === currentFile ? 'primary.main' : '' }} >
                                 {item}
                              </ListItemText>
                           </ListItemButton>
                        }
                        {item !== nowUsedFile ?
                           (onEditName && item === oldName) ?
                              <>
                                 <IconButton
                                    onClick={() => {
                                       handleRename(item)
                                    }}
                                 >
                                    <SaveOutlinedIcon color="success" fontSize="small" />
                                 </IconButton>
                                 <IconButton onClick={handleCloseEditName}><CloseOutlinedIcon color="error" fontSize="small" /></IconButton>
                              </> :
                              <>
                                 <IconButton
                                    onClick={() => {
                                       handleStartEditName(item)
                                    }}
                                 >
                                    <EditOutlinedIcon color="primary" fontSize="small" />
                                 </IconButton>
                                 <TouPageFileDeleteButton
                                    profile={item}
                                    currentFile={currentFile}
                                    handleRefreshList={handleRefreshList}
                                    handleBackToNowUsedFile={handleBackToNowUsedFile}
                                 />
                              </>
                           :
                           <></>
                        }
                     </ListItem>
                  ))
                  :
                  <ListItem></ListItem>
               }
               <ListItem disablePadding >
                  <ListItemButton
                     onClick={() => handleAddFile()}
                     disabled={
                        touDataList ? touDataList.filter(item => item === '新檔案').length > 0 : true
                     }
                  >
                     <ListItemText>
                        <AddIcon fontSize="small" />
                     </ListItemText>
                  </ListItemButton>
               </ListItem>
            </List>
            {/*-----當前檔案資料-----*/}
            <Box display={'flex'} alignItems={'center'} my={1} color="darkbutton.light" >
               <InsertDriveFileOutlinedIcon fontSize="small" />
               <Typography ml={1} >
                  當前檔案資訊
               </Typography>
            </Box>
            <List disablePadding >
               <ListItem>
                  <Typography mr={1} color="darkbutton.light" >名稱:</Typography>
                  <Typography>{currentFile}</Typography>
               </ListItem>
               <ListItem>
                  <Typography mr={1} color="darkbutton.light" >夏季日期:</Typography>
                  {touDataEdit ?
                     <Typography>
                        {`${touDataEdit.summer_date.start.toString().slice(0, -2)}/${touDataEdit.summer_date.start % 100}-
                        ${touDataEdit.summer_date.end.toString().slice(0, -2)}/${touDataEdit.summer_date.end % 100}`}
                     </Typography>
                     :
                     <></>
                  }
                  <TouPageSummerDateSetting handleSetSummerDate={handleSetSummerDate} />
               </ListItem>
            </List>
            {/*-----工具欄-----*/}
            <Box display={'flex'} alignItems={'center'} my={1} color="darkbutton.light" >
               <SettingsOutlinedIcon fontSize="small" />
               <Typography ml={1} >
                  設定工具
               </Typography>
            </Box>
            <List disablePadding >
               <ListItem>
                  <Typography mr={1} color="darkbutton.light" >快速設定統一電價:</Typography>
                  <TextField
                     value={onePrice}
                     type="number"
                     autoComplete="off"
                     size="small"
                     name="onePrice"
                     sx={{
                        width: 120
                     }}
                     onChange={(e) => handlePriceChange(e.target.value, e.target.name)}
                     onClick={() => {
                        if (openKeyboard) {
                           handlePriceChange(inputValue, 'onePrice')
                        }
                     }}
                     placeholder="輸入數字"
                  />
                  <Button onClick={handleQuickPriceSetting}>輸入</Button>
               </ListItem>
               <ListItem>
                  <Typography mr={1} color="darkbutton.light" >快速增減電價:</Typography>
                  <TextField
                     value={upDownPrice}
                     type="number"
                     autoComplete="off"
                     size="small"
                     name="upDownPrice"
                     sx={{
                        width: 120
                     }}
                     onChange={(e) => handlePriceChange(e.target.value, e.target.name)}
                     onClick={() => {
                        if (openKeyboard) {
                           handlePriceChange(inputValue, 'upDownPrice')
                        }
                     }}
                     placeholder="輸入數字"
                  />
                  <Button onClick={handleUpDownPrice}>輸入</Button>
               </ListItem>
               <ListItem disablePadding sx={{ my: 1 }} >
                  <Button
                     fullWidth
                     variant={touData === touDataEdit ? 'outlined' : 'contained'}
                     onClick={handleDataSave}
                  >
                     儲存
                  </Button>
                  {touData !== touDataEdit &&
                     <Button
                        fullWidth
                        variant="outlined"
                        onClick={handleReset}
                        sx={{ marginLeft: 1 }}
                     >
                        取消變更
                     </Button>
                  }
               </ListItem>
               <ListItem disablePadding sx={{ my: 1 }} >
                  <Button
                     fullWidth
                     variant="outlined"
                     onClick={handleEditNewName}
                  >
                     另存新檔
                  </Button>
               </ListItem>
               <ListItem disablePadding sx={{ my: 1 }} >
                  <Button
                     fullWidth
                     variant="outlined"
                     onClick={handleUseThisFile}
                  >
                     使用此檔案
                  </Button>
               </ListItem>
            </List>
            <TouPageSaveNewFileDialog
               open={newNameDialogOpen}
               handleClose={handleNewNameDialogClose}
               handleSaveNewFile={handleSaveNewFile}
            />
            <TouPageRunThisDialog
               open={runThisDialog}
               file={nowClickFile}
               handleClose={handleCloseRunThisDialog}
               handleSetNowUseFile={handleSetNowUseFile}
            />
         </Box>
         {/*-----右邊表格顯示區-----*/}
         <Box sx={{ width: isSmallScreen ? '100%' : '78%', height: paperHeight }} >
            <Grid container width={'100%'} height={'100%'} >
               {touList.map((item) => (
                  <Grid
                     item
                     lg={6}
                     key={item.name}
                     component={Card}
                     onDrop={e => handleDrop(e, item.day)}
                     onDragOver={handleDragOver}
                     sx={{
                        border: 1,
                        borderColor: 'divider',
                        bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : '',
                        backdropFilter: 'blur(20px)',
                        boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
                     }}
                  >
                     <CardActionArea
                        onClick={() => handleOpenTouDialog(item)}
                        draggable
                        onDragStart={e => handleDragStart(e, item.day)}
                     >
                        <TouPageChart touData={touDataEdit} day={item.day} />
                     </CardActionArea>
                  </Grid>
               ))}
            </Grid>
            <TouPageTouDialog
               open={touDialogOpen}
               handleClose={handleCloseTouDialog}
               handleEditPerTouData={handleEditPerTouData}
               touData={touDataEdit}
               day={selectedDay}
            />
         </Box>
      </Stack>
   );
};
