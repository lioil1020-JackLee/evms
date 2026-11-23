import React, { createContext, useContext, useCallback, ReactNode, useState } from 'react';
import { apiGet } from '../public_functions/ApiFunctions';
import { FloorList } from '../interfaces';

interface DataContextProps {
   floorListApi: FloorList[] | undefined;
   refreshFloorList: () => Promise<void>;
   markingCharger: (id: string) => void;
}

export const DataContext = createContext<DataContextProps | undefined>(undefined);

interface FloorListProviderProps {
   children: ReactNode;
}

export const FloorListProvider: React.FC<FloorListProviderProps> = ({ children }) => {
   const [floorListApi, setFloorListApi] = useState<FloorList[] | undefined>(undefined);

   const refreshFloorList = useCallback(async () => {
      const url = 'administration/floor';
      const token = localStorage.getItem('token');
      const json = await apiGet(url, token);
      if (json) {
         setFloorListApi(json);
         console.log('有讀到json');
      } else {
         console.log('沒讀到json');
      }
   }, []);

   const markingCharger = (id: string) => {
      const newList = floorListApi ?
      floorListApi.map((page) => {
         return {
            ...page,
            Svg: {
               ...page.Svg,
               singlePlugEV: page.Svg.singlePlugEV.map((item) => {
                  if (item.chargerId === id) {
                     return {
                        ...item,
                        marking: true
                     }
                  }
                  return {
                     ...item,
                     marking: false
                  }
               }),
               twoPlugEV: page.Svg.twoPlugEV.map((item) => {
                  if (item.chargerId === id) {
                     return {
                        ...item,
                        marking: true
                     }
                  }
                  return {
                     ...item,
                     marking: false
                  }
               }),
            }
         }
      })
      : []
      setFloorListApi(newList)
   }

   return (
      <DataContext.Provider value={{ floorListApi, refreshFloorList, markingCharger }}>
         {children}
      </DataContext.Provider>
   );
};

export const useFloorList = () => {
   const context = useContext(DataContext);
   if (context === undefined) {
      throw new Error('useData must be used within a DataProvider');
   }
   return context;
};
