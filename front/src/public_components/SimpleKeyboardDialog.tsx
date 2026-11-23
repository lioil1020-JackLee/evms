import { Drawer, IconButton, useTheme, Button } from '@mui/material';
import Keyboard from 'react-simple-keyboard';
import 'react-simple-keyboard/build/css/index.css';
import { useKeyboard } from './KeyBoardContext';
import Close from '@mui/icons-material/Close';
import { useRef, useCallback, useState } from 'react';
import KeyboardHideOutlinedIcon from '@mui/icons-material/KeyboardHideOutlined';
import VerticalAlignTopOutlinedIcon from '@mui/icons-material/VerticalAlignTopOutlined';
import VerticalAlignBottomOutlinedIcon from '@mui/icons-material/VerticalAlignBottomOutlined';

interface SimpleKeyboardDialogProps {
   open: boolean;
   handleClose: () => void;
}

const layout = {
   'default': [
     '` 1 2 3 4 5 6 7 8 9 0 - = {bksp}',
     ' q w e r t y u i o p [ ] \\',
     ' a s d f g h j k l ; \' ',
     '{shift} z x c v b n m , . / {shift}',
     '.com @ {space}'
   ],
   'shift': [
     '~ ! @ # $ % ^ &amp; * ( ) _ + {bksp}',
     ' Q W E R T Y U I O P { } |',
     ' A S D F G H J K L : " ',
     '{shift} Z X C V B N M &lt; &gt; ? {shift}',
     '.com @ {space}'
   ]
 }

const display = {
   '{space}': 'space',
   '{shift}': 'shift',
   '{bksp}': 'backspace'
}

export default function SimpleKeyboardDialog({ open, handleClose }: SimpleKeyboardDialogProps) {
   const { inputValue, setInputValue } = useKeyboard();
   const theme = useTheme();
   const keyboardRef = useRef<any>(null);
   const [keyboardPosition, setKeyboardPosition] = useState<'bottom' | 'top'>('bottom');
   const [layoutName, setLayoutName] = useState('default');

   const setKeyboardRef = useCallback((instance: any) => {
      keyboardRef.current = instance;
   }, []);

   const onChange = (input: string) => {
      setInputValue(input);
   };

   const onKeyPress = (value: string) => {
      if (value === '{shift}') {
         if (layoutName === 'default') {
            setLayoutName('shift')
         } else {
            setLayoutName('default')
         }
      }
   };

   const handleClickClose = () => {
      if (keyboardRef.current) {
         handleClose();
         keyboardRef.current.setInput('')
      }
   };

   const handleClean = () => {
      if (keyboardRef.current) {
         keyboardRef.current.setInput('')
         setInputValue('')
      }
   };

   return (
      <Drawer
         sx={{ display: open ? 'block' : 'none', position: 'fixed', zIndex: 2000 }}
         open={open}
         onClose={handleClose}
         anchor={keyboardPosition}
         variant="permanent"
      >
         <div style={{ width: '100%', display: 'flex', alignItems: 'center', paddingLeft: 20, height: '70px' }}>
            <div>
               <IconButton
                  sx={{ marginRight: 2 }}
                  onClick={() => {
                     if (keyboardPosition === 'bottom') {
                        setKeyboardPosition('top')
                     } else {
                        setKeyboardPosition('bottom')
                     }
                  }}
               >
                  {keyboardPosition === 'bottom' ? <VerticalAlignTopOutlinedIcon /> : <VerticalAlignBottomOutlinedIcon />}
               </IconButton>
            </div>
            <h2 style={{ width: '94%' }}>{inputValue}</h2>
            <div style={{ flexGrow: 1 }}>
               <Button onClick={handleClean}>clr</Button>
            </div>
            <div style={{ flexGrow: 1 }}>
               <IconButton onClick={handleClickClose}><KeyboardHideOutlinedIcon /></IconButton>
            </div>
         </div>
         <Keyboard
            layout={layout}
            display={display}
            keyboardRef={setKeyboardRef}
            onChange={onChange}
            onKeyPress={onKeyPress}
            layoutName={layoutName}
            theme={ theme.palette.mode === 'dark' ? "hg-theme-default myTheme1" : ''}
         />
      </Drawer>
   )
}
