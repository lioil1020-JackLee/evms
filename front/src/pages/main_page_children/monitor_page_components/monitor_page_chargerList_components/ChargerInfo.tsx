import { List, ListItemText, ListItemButton, Divider, Typography } from "@mui/material"
import { useData } from "../../../../public_components/ChargerContext"
import { useState } from "react"
import AddCharger from "./AddCharger"
import ChargerSearchBar from "./ChargerSearchBar"
import ChargerDetailInfo from "./ChargerDetailInfo"
import { useFloorList } from "../../../../public_components/FloorListContext"
import GetChargerStatus from "../../../../public_functions/GetChargerStatus"
import { useOutletContext } from 'react-router-dom';
import { StatusData } from "../../../../interfaces"
import GetChargingPower from "../../../../public_functions/GetChargingPower"

interface ChargerInfoProps {
   contentHeight: string
}

export default function ChargerInfo({
   contentHeight
}: ChargerInfoProps) {
   const { data, twoPlugChargerList } = useData();
   const [openAddDialog, setOpenAddDialog] = useState(false);
   const [searchLabel, setSearchLabel] = useState('');
   const [selectedId, setSelectedId] = useState('');
   const [openDetailDialog, setOpenDetailDialog] = useState(false);
   const { markingCharger } = useFloorList();
   const statusData: StatusData[] | null = useOutletContext();

   const handleCloseAddDialog = () => {
      setOpenAddDialog(false)
   }

   const handleSearchLabelChange = (label: string) => {
      setSearchLabel(label)
   }

   const handleCleanSearchLabel = () => {
      setSearchLabel('')
   }

   const handleCloseDetailDialog = () => {
      setOpenDetailDialog(false)
   }

   const handleChargerClick = (id: string) => {
      setSelectedId(id);
      setOpenDetailDialog(true);
   }

   const handleChargerOMO = (id: string) => {
      markingCharger(id)
   }

   const handleChargerOML = () => {
      markingCharger('')
   }

   const filterData = data ?
      data.filter(charger =>
         charger.ChargerId.toLowerCase().includes(searchLabel.toLowerCase()) ||
         charger.Alias?.toLowerCase().includes(searchLabel.toLowerCase())
      )
      : []

   return (
      <>
         <ChargerSearchBar
            searchLabel={searchLabel}
            handleSearchLabelChange={handleSearchLabelChange}
            handleCleanSearchLabel={handleCleanSearchLabel}
         />
         <List
            sx={{
               overflow: 'auto',
               height: contentHeight
            }}

         >
            {data ?
               filterData.map((item) => (
                  <ListItemButton
                     key={item.ChargerId}
                     onClick={() => handleChargerClick(item.ChargerId)}
                     onMouseOver={() => handleChargerOMO(item.ChargerId)}
                     onMouseLeave={() => handleChargerOML()}
                  >
                     <ListItemText sx={{ width: '10%' }}>
                        {item.Connectors === 1 ? '單' : '雙'}
                     </ListItemText>
                     <ListItemText
                        primary={item.Alias ? item.Alias : '未命名'}
                        secondary={item.ChargerId}
                        sx={{ width: '30%', textAlign: 'left' }}
                     />
                     <ListItemText
                        secondary={item.IP ? item.IP : '無IP資訊'}
                        sx={{ width: '15%' }}
                     >
                     </ListItemText>
                     <GetChargingPower statusData={statusData} twoPlugChargerList={twoPlugChargerList} id={item.ChargerId} />
                     <ListItemText
                        sx={{
                           width: '15%',
                           textAlign: 'right',
                           color: item.IsConnected === 1 ? 'primary.main' : 'darkbutton.light',
                           '& .MuiTypography-root': {
                              fontSize: '14px'
                           }
                        }}
                     >
                        {item.IsConnected === 0 ? '未設點' : '已設點'}
                     </ListItemText>
                     <ListItemText
                        sx={{
                           width: '15%',
                           textAlign: 'right',
                           color: 'warning.main',
                           '& .MuiTypography-root': {
                              fontSize: '14px'
                           }
                        }}
                     >
                        <GetChargerStatus statusData={statusData} twoPlugChargerList={twoPlugChargerList} id={item.ChargerId} />
                     </ListItemText>
                  </ListItemButton>
               ))
               :
               <></>
            }
            {localStorage.getItem('userName') === 'admin' &&
               <ListItemButton
                  sx={{
                     justifyContent: 'center',
                     fontSize: '20px',
                     border: 0.5,
                     borderColor: 'divider'
                  }}
                  onClick={() => setOpenAddDialog(true)}
               >
                  +
               </ListItemButton>
            }
         </List>
         <Divider />
         <Typography textAlign="center" pt={2} color={'darkbutton.light'}>
            總數:{data?.length}支樁
         </Typography>
         <AddCharger open={openAddDialog} handleClose={handleCloseAddDialog} />
         <ChargerDetailInfo ChargerId={selectedId} open={openDetailDialog} handleClose={handleCloseDetailDialog} />
      </>
   )
}
