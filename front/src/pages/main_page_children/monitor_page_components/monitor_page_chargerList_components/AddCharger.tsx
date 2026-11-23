import { Dialog, DialogTitle, DialogContent, TextField, DialogActions,
   Button, Slide, Stack, FormControl, InputLabel, Select, MenuItem, IconButton } from "@mui/material";
import { TransitionProps } from '@mui/material/transitions';
import { forwardRef, useEffect, useState } from "react";
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import { useAlert } from "../../../../public_components/AlertContext";
import AddIcon from '@mui/icons-material/Add';
import { apiPost } from "../../../../public_functions/ApiFunctions";
import { useData } from "../../../../public_components/ChargerContext";
import { useMessage } from "../../../../public_components/MessageContext";
import { getCurrentTime } from "../../../../public_functions/CurrentTime";
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined';
import { useKeyboard } from "../../../../public_components/KeyBoardContext";

interface ChargerPageDetailProps {
   open: boolean;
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

const addChargerList = [
   {name: 'ChargerId', label: '充電樁ID', inputType: 'text'},
   {name: 'RatedPower', label: '額定功率', inputType: 'number'},
]

export default function AddCharger ({ open, handleClose }: ChargerPageDetailProps ) {
   const [error, setError] = useState<string[]>([]);
   const [idError, setIdError] = useState<boolean>(false);
   const [newCharger, setNewCharger] = useState({
      ChargerId: '',
      Manufactor: '',
      RatedPower: '',
   });
   const { showAlert } = useAlert();
   const { refreshChargerData } = useData();
   const { addMessage } = useMessage();
   const { openKeyboard, toggleKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      if (!open) {
         setNewCharger({
            ChargerId: '',
            Manufactor: '',
            RatedPower: '',
         })
         setError([]);
         setIdError(false);
      }
   },[open])

   const handleChange = (value: string, name: string) => {
      if (name === 'RatedPower' && Number(value) < 0) {
      } else {
         setError([]);
         setIdError(false);
         setNewCharger(prev => ({
            ...prev,
            [name]: value
         }))
      }
   };

   const handleSave = () => {
      const errorList: string[] = [];
      type ChargerKeys = keyof typeof newCharger;

      for (const key in newCharger) {
        if (newCharger[key as ChargerKeys] === '') {
          errorList.push(key);
        }
      }

      if (errorList.length === 0) {
         const postCharger = async () => {
            const url = 'administration/charger';
            const token = localStorage.getItem('token');
            const json = await apiPost(url, token, newCharger);
            if (json) {
               if (json.result === 'ok') {
                  showAlert('新增成功!');
                  refreshChargerData();
                  handleClose();
                  addMessage(`${getCurrentTime()}新增了一支充電樁`);
               } else {
                  setIdError(true);
               }
            }
         };
        postCharger();
      } else {
        setError(errorList);
      }
    };


   return (
      <Dialog
        fullWidth
        maxWidth={'sm'}
        open={open}
        TransitionComponent={Transition}
        onClose={handleClose}
      >
         <DialogTitle>新增充電樁</DialogTitle>
         <DialogContent>
            <Stack spacing={2} pt={2} >
               {addChargerList.map((item) => (
                  <TextField
                     key={item.name}
                     required
                     value={(newCharger as any)[item.name]}
                     autoComplete="off"
                     fullWidth
                     helperText={
                        error.includes(item.name) ?
                        '不能為空' :
                        idError && item.name === 'ChargerId' ? '充電樁ID重複' : ''
                     }
                     label={item.label}
                     type={item.inputType}
                     onChange={(e) => handleChange(e.target.value, item.name)}
                     onClick={() => {
                        if (openKeyboard) {
                           handleChange(inputValue, item.name)
                        }
                     }}
                  />
               ))}
               <FormControl fullWidth error={error.includes('Manufactor')} >
                  <InputLabel required >
                     製造商
                  </InputLabel>
                  <Select
                     value={newCharger.Manufactor}
                     label="製造商"
                     onChange={(e) => handleChange(e.target.value, 'Manufactor')}
                  >
                     <MenuItem value={'ZerovaTech'}>
                        ZerovaTech
                     </MenuItem>
                     <MenuItem value={'Phoenix'} >
                        Phoenix
                     </MenuItem>
                  </Select>
               </FormControl>
            </Stack>
         </DialogContent>
         <DialogActions>
            <IconButton onClick={toggleKeyboard}><KeyboardOutlinedIcon /></IconButton>
            <Button onClick={handleSave} color="success" startIcon={<AddIcon />} >
               新增
            </Button>
            <Button onClick={handleClose} color="error" startIcon={<CloseOutlinedIcon />} >
               取消
            </Button>
         </DialogActions>
      </Dialog>
   );
}
