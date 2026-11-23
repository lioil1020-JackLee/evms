import { Collapse, Tooltip, Box, IconButton, Icon, Stack } from "@mui/material";
import { useRef, useState, useEffect } from "react";
import SinglePlugDialog from "./SinglePlugDialog";
import HighlightAltIcon from '@mui/icons-material/HighlightAlt';
import Rotate90DegreesCcwIcon from '@mui/icons-material/Rotate90DegreesCcw';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import { useFloorList } from "../../../public_components/FloorListContext";
import { FloorList } from "../../../interfaces";
import { apiPut, apiUploadStatic } from "../../../public_functions/ApiFunctions";
import TitleIcon from '@mui/icons-material/Title';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import EvStationIcon from '@mui/icons-material/EvStation';
import PanoramaOutlinedIcon from '@mui/icons-material/PanoramaOutlined';
import { useAlert } from "../../../public_components/AlertContext";
import MenuIcon from '@mui/icons-material/Menu';
import KeyboardCapslockIcon from '@mui/icons-material/KeyboardCapslock';
import { Close } from "@mui/icons-material";
import AddIcon from '@mui/icons-material/Add';

interface MonitorPageSvgToolProps {
   mod: string;
   clickSvgCI: string;
   floorList: FloorList[];
   selectedText: number | null;
   toBeDeletedId: string[];
   handleDeleteText: () => void;
   changeMode: (mode: string) => void;
   handleChangeSeletedCI: (id: string) => void;
   handleDelete: () => void;
   handleRotate: () => void;
   handleChangeBackgroundImg: (fileName: string) => void;
   handleDisconnectedCI: (id: string) => void;
}

export default function MonitorPageSvgTool({ mod, clickSvgCI, floorList, selectedText, toBeDeletedId,
   changeMode, handleChangeSeletedCI, handleDelete, handleRotate, handleChangeBackgroundImg,
   handleDeleteText, handleDisconnectedCI }: MonitorPageSvgToolProps) {
   const [openSPD, setOpenSPD] = useState<boolean>(false);
   const { refreshFloorList } = useFloorList();
   const hiddenFileInput = useRef<HTMLInputElement>(null);
   const { showAlert, showError } = useAlert();
   const [openMenu, setOpenMenu] = useState(false);
   const [isFloorDataChange, setIsFloorDataChange] = useState(false);

   useEffect(() => {
      if (mod === 'edit' || mod === 'text' || mod === 'addText') {
         setIsFloorDataChange(true)
      }
   }, [floorList])

   const handleCloseSPD = () => {
      setOpenSPD(false);
   };

   const handleEdit = () => {
      changeMode('edit');
   };

   const handleCancel = () => {
      changeMode('look');
      handleChangeSeletedCI('');
      refreshFloorList();
      setIsFloorDataChange(false);
   };


   const handleSave = async () => {
      const body = {
         Data: floorList
      };
      const url = 'administration/floor';
      const token = localStorage.getItem('token');
      const json = await apiPut(url, token, body);
      if (json) {
         if (json.result === 'ok') {
            if (toBeDeletedId.length > 0) {
               toBeDeletedId.map(id => {
                  handleDisconnectedCI(id)
               })
            }
            refreshFloorList();
            changeMode('look');
            setIsFloorDataChange(false);
            showAlert('畫面儲存成功')
         }
      }
   };

   const handleImportPicture = () => {
      if (hiddenFileInput.current) {
         hiddenFileInput.current.click();
      }
   };

   const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
         const fileName = file.name;
         console.log(fileName);
         const formData = new FormData();
         formData.append('file', file);
         formData.forEach((value, key) => {
            console.log(key, value);
         });
         const uploadData = async () => {
            const url = 'uploadStatic';
            const json = await apiUploadStatic(url, formData);
            if (json) {
               showAlert('照片上傳成功');
               handleChangeBackgroundImg(fileName);
            } else {
               showError('上傳失敗');
            }
         }
         uploadData();
      }
   };

   return (
      <>
         <Box
            sx={{
               position: 'absolute',
               top: '10px',
               left: '5px',
               '& .MuiSvgIcon-root': {
                  width: 23,
                  height: 23
               }
            }}
         >
            {mod === 'look' ?
               <IconButton onClick={() => { setOpenMenu(!openMenu) }}>
                  {!openMenu ? <MenuIcon /> : <KeyboardCapslockIcon />}
               </IconButton> :
               <IconButton onClick={() => { handleCancel() }} color="error">
                  <Close />
               </IconButton>
            }
            <Collapse in={openMenu} timeout="auto">
               {mod === 'edit' &&
                  <Stack direction={'column'}>
                     <IconButton disabled={!clickSvgCI} onClick={handleRotate}>
                        <Tooltip title="旋轉點位">
                           <Rotate90DegreesCcwIcon />
                        </Tooltip>
                     </IconButton>
                     <IconButton disabled={!clickSvgCI} onClick={handleDelete} color="error">
                        <Tooltip title="刪除">
                           <DeleteOutlineOutlinedIcon />
                        </Tooltip>
                     </IconButton>
                     <IconButton onClick={handleSave} disabled={!isFloorDataChange} color="success">
                        <Tooltip title="儲存" >
                           <SaveOutlinedIcon />
                        </Tooltip>
                     </IconButton>
                  </Stack>
               }
               {mod === 'look' &&
                  <Stack direction={'column'}>
                     <IconButton onClick={() => { setOpenSPD(true); changeMode('look'); }}>
                        <Tooltip title="新增充電樁點位">
                           <EvStationIcon />
                        </Tooltip>
                     </IconButton>
                     <IconButton onClick={handleEdit}>
                        <Tooltip title="充電樁編輯工具" >
                           <HighlightAltIcon />
                        </Tooltip>
                     </IconButton>
                     <IconButton onClick={handleImportPicture}>
                        <Tooltip title="匯入底圖" >
                           <PanoramaOutlinedIcon />
                        </Tooltip>
                     </IconButton>
                     <input
                        type="file"
                        accept="image/png, image/jpeg"
                        style={{ display: 'none' }}
                        ref={hiddenFileInput}
                        onChange={handleFileChange}
                     />
                     <IconButton onClick={() => changeMode('text')}>
                        <Tooltip title="文字編輯">
                           <TitleIcon />
                        </Tooltip>
                     </IconButton>
                  </Stack>
               }
               {mod === 'text' &&
                  <Stack direction={'column'}>
                     <IconButton onClick={() => changeMode('addText')}>
                        <Tooltip title="新增文字">
                           <AddIcon color="primary" />
                        </Tooltip>
                     </IconButton>
                     <IconButton disabled={selectedText === null} onClick={handleDeleteText} color="error">
                        <Tooltip title="刪除">
                           <DeleteOutlineOutlinedIcon />
                        </Tooltip>
                     </IconButton>
                     <IconButton onClick={handleSave} disabled={!isFloorDataChange} color="success">
                        <Tooltip title="儲存" >
                           <SaveOutlinedIcon />
                        </Tooltip>
                     </IconButton>
                  </Stack>
               }
            </Collapse>
         </Box>
         <SinglePlugDialog
            open={openSPD}
            handleClose={handleCloseSPD}
            changeMode={changeMode}
            handleChangeSeletedCI={handleChangeSeletedCI}
         />
      </>
   );
};
