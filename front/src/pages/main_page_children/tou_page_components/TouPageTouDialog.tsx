import { Dialog, IconButton, DialogContent, DialogContentText,
   DialogActions, Button, Slide, Slider, Stack, Tooltip, Divider, TextField } from "@mui/material";
import { TransitionProps } from '@mui/material/transitions';
import { ChangeEvent, forwardRef, useEffect, useState } from "react";
import { TouData } from "../../../interfaces";
import TouPageChartForDialog from "./TouPageChartForDialog";
import { TimePeriod } from "../../../interfaces";
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import KeyboardAltOutlinedIcon from '@mui/icons-material/KeyboardAltOutlined';
import { useKeyboard } from "../../../public_components/KeyBoardContext";

interface TouPageTouDialogProps {
   open: boolean;
   handleClose: (event: any, reason: string) => void;
   handleEditPerTouData: (perData: TimePeriod[], day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU'| '') => void;
   touData: TouData | undefined;
   day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | '';
}

const Transition = forwardRef(function Transition(
   props: TransitionProps & {
      children: React.ReactElement<any, any>;
   },
   ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

const markList = () => {
   let mlist = [];
   for (let i = 0; i<=24; i++) {
      mlist.push({ value: i, label: `${i}` })
   }
   return mlist;
};

function toStringTime (time:number) {
   const hour = String(Math.floor(time/100)).padStart(2,'0');
   const sec = String(time%100).padStart(2,'0');
   return `${hour}:${sec}`;
};

export default function TouPageTouDialog ({open, day, touData, handleClose, handleEditPerTouData}: TouPageTouDialogProps ) {
   const [perDateData, setperDateData] = useState<TimePeriod[] | undefined>(undefined);
   const [value, setValue] = useState<number[]>([]);
   const { toggleKeyboard, openKeyboard, inputValue } = useKeyboard();

   const apiData = {
      SSA: touData?.data.summer.saturday,
      SN: touData?.data.summer.normal_day,
      SSU: touData?.data.summer.sunday,
      NN: touData?.data.non_summer.normal_day,
      NSA: touData?.data.non_summer.saturday,
      NSU: touData?.data.non_summer.sunday,
   };

   useEffect(() => {
      if (day === '') {
         return
      } else {
         if (touData && apiData[day]) {
            setperDateData(apiData[day] as TimePeriod[] | undefined);
            const spot = apiData[day]?.map(item => Math.floor(item.end/100) + (item.end%100)/60,).slice(0, -1);
            setValue(spot as number[]);
         }
      }
   }, [touData, day]);

   useEffect(() => {
      if (perDateData) {
         const newperDateData = () => {
            if (value.length === 0) {
               return [{
                  start: 0,
                  end: 2400,
                  price: perDateData[0].price,
                  name: perDateData[0].name,
               }]
            } else {
               const dataList = value.map((item, index) => {
                  if (index === 0) {
                     return {
                        start: 0,
                        end: Math.floor(item)*100 + (item % 1)*60,
                        price: perDateData[0].price,
                        name: perDateData[0].name,
                     }
                  } else {
                     return {
                        start: Math.floor(value[index-1])*100 + (value[index-1] % 1)*60,
                        end: Math.floor(item)*100 + (item % 1)*60,
                        price: perDateData[index]? perDateData[index].price : 1,
                        name: perDateData[index]? perDateData[index].name : '新時段',
                     }
                  }
               })
               dataList.push({
                  start: Math.floor(value[value.length-1])*100 + (value[value.length-1] % 1)*60,
                  end: 2400,
                  price: perDateData[value.length] ? perDateData[value.length].price : 1,
                  name: perDateData[value.length] ? perDateData[value.length].name : '新時段',
               })

               return dataList
            }
         }
         setperDateData(newperDateData());
      }
   },[value])

   const minDistance = 0.5;
   const handleSliderChange = (event: Event, newValue: number | number[], activeThumb: number) => {
      if (!Array.isArray(newValue)) return;

      // 確保當前活動滑點不會是0或24
      if (newValue[activeThumb] <= 0) {
         newValue[activeThumb] = 0.5;
      } else if (newValue[activeThumb] >= 24) {
         newValue[activeThumb] = 23.5;
      }

      // 如果當前活動滑點太接近前一個滑點，調整其值
      if (activeThumb > 0 && newValue[activeThumb] - newValue[activeThumb - 1] < minDistance) {
         newValue[activeThumb] = newValue[activeThumb - 1] + minDistance;
      }

      // 如果當前活動滑點太接近後一個滑點，調整其值
      if (activeThumb < newValue.length - 1 && newValue[activeThumb + 1] - newValue[activeThumb] < minDistance) {
         newValue[activeThumb] = newValue[activeThumb + 1] - minDistance;
      }

      setValue([...newValue]);
   };

   const addMarker = () => {
      if (value.length < 6 ) {

         let lastValue = value[value.length - 1];
         if (lastValue < 23.5) {
            setValue([...value, lastValue + minDistance]);
         }
      }
      if (value.length === 0) {

         setValue([12]);
      }
   };

   const removeMarker = () => {
      setValue(value.slice(0, -1));
   };

   const handleSubmit = () => {
      handleEditPerTouData(perDateData as TimePeriod[] , day);
      handleClose(null, '');
   };

   const handleTextChange = (value: string, name:string,  index: number) => {
      if (name === 'price') {
         if (parseFloat(value) >= 0) {
            setperDateData((prevData: TimePeriod[] | undefined) => {
               if (prevData) {
                  const updatedData = [...prevData];
                  updatedData[index] = { ...updatedData[index], price: parseFloat(value) };
                  return updatedData;
               } else {
                  return [];
               }
            });
         }
      }
      if (name === 'name') {
         setperDateData((prevData: TimePeriod[] | undefined) => {
            if (prevData) {
               const updatedData = [...prevData];
               updatedData[index] = { ...updatedData[index], name: value };
               return updatedData;
            } else {
               return [];
            }
         });
      }
   };

   return (
      <Dialog
         fullWidth
         maxWidth={'lg'}
         open={open}
         TransitionComponent={Transition}
         onClose={handleClose}
      >
         <DialogContent>
            <TouPageChartForDialog perDateData={perDateData} day={day} />
         </DialogContent>
         <DialogContent sx={{mt: -5, pl: 17.5, pr: 17}} >
               <Slider
                  disabled={value.length === 0}
                  track={false}
                  disableSwap
                  value={value}
                  min={0}
                  max={24}
                  step={0.5}
                  onChange={handleSliderChange}
                  marks={markList()}
                  sx={{
                     '& .MuiSlider-thumb': {
                        height: 15,
                        width: 15,
                        backgroundColor: '#fff',
                        border: '2px solid currentColor',
                        '&:focus, &:hover, &.Mui-active, &.Mui-focusVisible': {
                           boxShadow: 'inherit',
                        },
                        '&:before': {
                           display: 'none',
                        },
                     },
                     '& .MuiSlider-rail': {
                        color: '#bfbfbf',
                        height: 3,
                     },
                  }}
               >
               </Slider>
         </DialogContent>
         <DialogActions sx={{pr:15}} >
            <Tooltip title="新增節點" >
               <IconButton onClick={addMarker} >
                  <AddIcon />
               </IconButton>
            </Tooltip>
            <Tooltip title="刪除節點">
               <IconButton onClick={removeMarker} >
                  <DeleteOutlineIcon color="error" />
               </IconButton>
            </Tooltip>
         </DialogActions>
         <Divider />
            {perDateData ?
               <DialogContent sx={{px: 17.5, pb: 0}} >
                  {perDateData.map((item, index) => (
                     <Stack
                        direction={'row'}
                        spacing={3}
                        key={index}
                        mb={1} alignItems={'center'}
                     >
                        <DialogContentText>{`第${index+1}時段`}</DialogContentText>
                        <DialogContentText>{`起始時間:${toStringTime(item.start)}`}</DialogContentText>
                        <DialogContentText>{`結束時間:${toStringTime(item.end)}`}</DialogContentText>
                        <DialogContentText>{`電價:`}</DialogContentText>
                        <TextField
                           size="small"
                           name="price"
                           type="number"
                           autoComplete="off"
                           value={item.price}
                           onChange={(e) => handleTextChange(e.target.value, e.target.name, index)}
                           onClick={() => {
                              if (openKeyboard) {
                                 handleTextChange(inputValue, 'price', index)
                              }
                           }}
                           sx={{
                              '& .MuiOutlinedInput-root': {
                                 height: '35px',
                                 width: '150px',
                                 bgcolor: 'darkbutton.dark'
                              },
                           }}
                        />
                        <DialogContentText>{`名稱:`}</DialogContentText>
                        <TextField
                           size="small"
                           name="name"
                           autoComplete="off"
                           value={item.name}
                           onChange={(e) => handleTextChange(e.target.value, e.target.name, index)}
                           onClick={() => {
                              if (openKeyboard) {
                                 handleTextChange(inputValue, 'name', index)
                              }
                           }}
                        />
                     </Stack>
                  ))}
               </DialogContent>
               :
               <></>
            }
         <DialogActions>
            <IconButton onClick={toggleKeyboard}><KeyboardAltOutlinedIcon /></IconButton>
            <Button onClick={handleSubmit}>確認</Button>
            <Button onClick={(e) => handleClose(e, '')} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
   );
}
