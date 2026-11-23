import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { BrowserRouter as Router } from 'react-router-dom';
import AppRouter from './AppRouter';
import { MessageProvider } from './public_components/MessageContext';
import { createContext, useEffect, useMemo, useState } from 'react';
import { PaletteMode } from '@mui/material';
import { AlertProvider } from './public_components/AlertContext';
import { useKeyboard } from './public_components/KeyBoardContext';
import SimpleKeyboardDialog from './public_components/SimpleKeyboardDialog';

const ColorModeContext = createContext({ toggleColorMode: () => { } });

function App() {
  const [mode, setMode] = useState<PaletteMode | undefined>('dark');
  const [isFirst, setIsFirst] = useState<boolean>(true);

  useEffect(() => {
    if (isFirst) {
      const localMode = localStorage.getItem('colorMode');
      if (localMode) {
        setMode(localMode as PaletteMode);
      }
      setIsFirst(false);
    }
    if (mode && !isFirst) {
      localStorage.setItem('colorMode', mode);
    }
  }, [mode]);

  const colorMode = useMemo(
    () => ({
      toggleColorMode: () => {
        setMode(prev => (prev === 'dark' ? 'light' : 'dark'))
      },
    }),
    [],
  );

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          ...(mode === 'light'
            ? {
              primary: {
                main: '#E09419',
                light: '#E8991A',
                dark: '#D48B17',
                contrastText: '#575755'
              },
              secondary: {
                main: '#23507A',
              },
              background: {
                default: 'rgba(200,200,200,1)',
                paper: '#FFFFFF'
              },
              lightcolor: {
                green: 'rgba(104,166,82,0.3)',
                red: 'rgba(225,50,50,0.3)'
              },
              lightbutton: {
                light: '#B4B4B4',
                main: '#6B6B6B',
                dark: '#3B3B3B'
              }
            }
            :
            {
              darkbutton: {
                light: '#B4B4B4',
                main: '#2A2A2A',
                dark: '#1E1E1E',
              },
              darkcolor: {
                green: '#367453',
                red: '#9E3A2F',
                brick: '#5E3834',
              }
            }
          ),
        },
        components: {
          MuiFormHelperText: {
            styleOverrides: {
              root: {
                color: '#FF5153',
              },
            },
          },
          MuiButton: {
            variants: [
              {
                props: { variant: 'contained' },
                style: {
                  backdropFilter: 'saturate(180%) blur(5px)',
                  backgroundColor: mode === 'light' ? 'rgba(249, 165, 27, 0.8)' : '',
                }
              }
            ]
          }
        },
      }),
    [mode],
  );

  const { openKeyboard, toggleKeyboard } = useKeyboard();

  return (
    <ColorModeContext.Provider value={colorMode} >
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <MessageProvider>
          <AlertProvider>
            <Router>
              <AppRouter ColorModeContext={ColorModeContext} />
            </Router>
            <SimpleKeyboardDialog open={openKeyboard} handleClose={toggleKeyboard} />
          </AlertProvider>
        </MessageProvider>
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export default App;
