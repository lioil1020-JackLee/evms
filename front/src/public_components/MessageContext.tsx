import React, { createContext, useContext, ReactNode, useState } from 'react';

interface DataContextProps {
   messageList: string[]
   addMessage : (text:string) => void;
   deleteMessage: () => void;
}

const DataContext = createContext<DataContextProps | undefined>(undefined);

interface AlertProviderProps {
   children: ReactNode;
}

export const MessageProvider: React.FC<AlertProviderProps> = ({ children }) => {
   const [messageList, setMessageList] = useState<string[]>([]);

   const addMessage = (text: string) => {
      const newList = [...messageList];
      newList.push(text);
      setMessageList(newList);
   };

   const deleteMessage = () => {
      setMessageList([]);
   };

   return (
      <DataContext.Provider value={{ messageList, addMessage, deleteMessage }}>
         {children}
      </DataContext.Provider>
   );
};

export const useMessage = () => {
   const context = useContext(DataContext);
   if (context === undefined) {
      throw new Error('useData must be used within a DataProvider');
   }
   return context;
};
