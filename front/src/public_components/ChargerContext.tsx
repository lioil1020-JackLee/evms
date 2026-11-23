import React, { createContext, useContext, useCallback, ReactNode, useState } from 'react';
import { apiGet } from '../public_functions/ApiFunctions';
import { ChargerList } from '../interfaces';

interface DataContextProps {
   data: ChargerList[] | undefined;
   refreshChargerData: () => Promise<void>;
   twoPlugChargerList: string[];
}

export const DataContext = createContext<DataContextProps | undefined>(undefined);

interface AlertProviderProps {
   children: ReactNode;
}

export const ChargerDataProvider: React.FC<AlertProviderProps> = ({ children }) => {
   const [data, setData] = useState<ChargerList[] | undefined>(undefined);
   const [twoPlugChargerList, setTwoPlugChargerList] = useState<string[]>([]);

   const refreshChargerData = useCallback(async () => {
      const url = 'administration/charger';
      const token = localStorage.getItem('token');
      const json = await apiGet(url, token);
      if (json) {
         setData(json);
         const getTwoPlug = () => {
            const myList: string[] = [];
            json.map((item: ChargerList) => {
               if (item.Connectors === 2) {
                  myList.push(item.ChargerId);
               }
            })
            return myList;
         }
         setTwoPlugChargerList(getTwoPlug());
      }
   }, []);

   return (
      <DataContext.Provider value={{ data, refreshChargerData, twoPlugChargerList }}>
         {children}
      </DataContext.Provider>
   );
};

export const useData = () => {
   const context = useContext(DataContext);
   if (context === undefined) {
      throw new Error('useData must be used within a DataProvider');
   }
   return context;
};
