import React, { createContext, useState, ReactNode, useCallback } from 'react';
import SuccessAlert from './SuccessAlert';
import ErrorAlert from './ErrorAlert';

type AlertContextType = {
  showAlert: (info: string) => void;
  showError: (info: string) => void;
  closeAlert: () => void;
};

const AlertContext = createContext<AlertContextType | undefined>(undefined);

interface AlertProviderProps {
  children: ReactNode;
}

export const AlertProvider: React.FC<AlertProviderProps> = ({ children }) => {
  const [alertInfo, setAlertInfo] = useState<string | null>(null);
  const [errorInfo, setErrorInfo] = useState<string | null>(null);
  const [openSuccess, setOpenSuccess] = useState<boolean>(false);
  const [openError, setOpenError] = useState<boolean>(false);

  const showAlert = useCallback((info: string) => {
    setAlertInfo(info);
    setOpenSuccess(true);
  }, []);

  const showError = useCallback((info: string) => {
    setErrorInfo(info);
    setOpenError(true);
  }, []);

  const closeAlert = useCallback(() => {
    setOpenSuccess(false);
    setOpenError(false);
  }, []);

   return (
     <AlertContext.Provider value={{ showAlert, closeAlert, showError }}>
       {children}
       <SuccessAlert
        success={openSuccess}
        info={alertInfo || ''}
        handleAlertClose={closeAlert}
      />
      <ErrorAlert // 新增組件
        error={openError}
        info={errorInfo || ''}
        handleAlertClose={closeAlert}
      />
     </AlertContext.Provider>
   );
};


export const useAlert = (): AlertContextType => {
  const context = React.useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within a AlertProvider');
  }
  return context;
};
