import { Stack, TextField, Button, useTheme } from "@mui/material";
import { useState } from "react";
import { NewUserData } from "../../../interfaces";
import { apiPost } from "../../../public_functions/ApiFunctions";
import { useAlert } from "../../../public_components/AlertContext";
import { useKeyboard } from "../../../public_components/KeyBoardContext";

interface UserPageDetailProps {
   handleRefreshData: () => void;
   handleSelectUser: (account: string) => void;
}

type TextAliasValue = {
   error: boolean;
   text: string;
};

type TextAliasType = Record<string, TextAliasValue>;

const textAliasDefault: TextAliasType = {
   Account: { error: false, text: ''},
   Name: { error: false, text: ''},
   CardId: { error: false, text: ''},
   Balance: { error: false, text: ''}
};

export default function UserPageAddUser({ handleRefreshData, handleSelectUser }: UserPageDetailProps) {
   const [textAlias, setTextAlias] = useState(textAliasDefault);
   const [newUserData, setNewUserData] = useState<Partial<NewUserData>>({
      Account: '',
      Name: '',
      CardId: '',
      Balance: 0
   });
   const { showAlert } = useAlert();
   const theme = useTheme();
   const { openKeyboard, inputValue} = useKeyboard();

   const handleChange = (value: any, id: keyof NewUserData) => {
      setTextAlias(textAliasDefault);
      setNewUserData(prevData => ({
         ...prevData,
         [id]: value
      }));
   };

   const handleSubmit = () => {
      const postNewUser = async () => {
         const url = 'administration/user';
         const token = localStorage.getItem('token');
         const json = await apiPost(url, token, newUserData);
         if (json.result === 'ok') {
            handleRefreshData();
            handleSelectUser(newUserData.Account as string);
            showAlert(`已新增${newUserData.Account}用戶!`);
         } else {
            const match = json.reason.match(/for key '(.*?)'/);
            if (match[1] === 'User.Account_UNIQUE') {
               setTextAlias(prevData => ({
                  ...prevData,
                  Account: {error: true, text: '帳號重複'}
               }));
            }
            if (match[1] === 'User.CardId_UNIQUE') {
               setTextAlias(prevData => ({
                  ...prevData,
                  CardId: {error: true, text: '卡號重複'}
               }));
            }
         }
      };

      const errorMessages: Record<keyof NewUserData, string> = {
         Account: '帳號不得為空',
         Name: '名稱不得為空',
         CardId: '卡號不得為空',
         Balance: '餘額不得為空'
      };

      const updatedTextAlias: TextAliasType = {};
      let hasError = false;

      for (const [key, value] of Object.entries(newUserData)) {
         if (!value && errorMessages[key as keyof NewUserData]) {
            hasError = true;
            updatedTextAlias[key] = { error: true, text: errorMessages[key as keyof NewUserData] };
         }
         if (key === 'CardId') {
            const cardRegex = /^[A-F0-9]{8}$/;
            if (!cardRegex.test(String(value))) {
               hasError = true;
               updatedTextAlias[key] = { error: true, text: '卡片格式錯誤' };
            }
         }
         if (key === 'Balance' && Number(value) < 0) {
            hasError = true;
            updatedTextAlias[key] = { error: true, text: '金額不能小於零' };
         }
      }

      if (hasError) {
         setTextAlias(prevData => ({
            ...prevData,
            ...updatedTextAlias
         }));
      } else {
         postNewUser();
      }
   };

   return (
      <Stack
         direction={'column'}
         spacing={3}
         mt={5}
         mx={10}
      >
         <TextField
            required
            value={newUserData.Account}
            helperText={textAlias.Account.text}
            autoComplete="off"
            size="small"
            label="帳號"
            onChange={(e) => handleChange(e.target.value, 'Account')}
            onClick={() => {
               if (openKeyboard) {
                  handleChange(inputValue, 'Account')
               }
            }}
         />
         <TextField
            required
            value={newUserData.Name}
            helperText={textAlias.Name.text}
            autoComplete="off"
            size="small"
            label="姓名"
            onChange={(e) => handleChange(e.target.value, 'Name')}
            onClick={() => {
               if (openKeyboard) {
                  handleChange(inputValue, 'Name')
               }
            }}
         />
         <TextField
            required
            value={newUserData.CardId}
            helperText={textAlias.CardId.text}
            autoComplete="off"
            size="small"
            label="卡號"
            onChange={(e) => handleChange(e.target.value, 'CardId')}
            onClick={() => {
               if (openKeyboard) {
                  handleChange(inputValue, 'CardId')
               }
            }}
         />
         <TextField
            required
            value={newUserData.Balance}
            helperText={textAlias.Balance.text}
            autoComplete="off"
            size="small"
            type="number"
            label="餘額"
            onChange={(e) => handleChange(e.target.value, 'Balance')}
            onClick={() => {
               if (openKeyboard) {
                  handleChange(inputValue, 'Balance')
               }
            }}
         />
         <Button
            variant="outlined"
            onClick={handleSubmit}
         >
            新增
         </Button>
      </Stack>
   );
};
