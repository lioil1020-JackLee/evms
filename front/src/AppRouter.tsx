import { Navigate, useRoutes } from "react-router-dom";
import MainPage from "./pages/MainPage";
import { useState } from 'react';
import LoginPage from "./pages/LoginPage";
import UserPage from "./pages/main_page_children/UserPage";
import MonitorPage from "./pages/main_page_children/MonitorPage";
import NofoundPage from "./pages/NofoundPage";
import ManagerAccountPage from "./pages/ManagerAccountPage";
import CardPage from "./pages/main_page_children/CardPage";
import TouPage from "./pages/main_page_children/TouPage";
import AccountingPage from "./pages/main_page_children/AccountingPage";
import HistoryPage from "./pages/main_page_children/HistoryPage";
import ModbusReconciliationPage from './pages/main_page_children/ModbusReconciliationPage';
import ChangePasswordPage from "./pages/manager_account_page_children/ChangePasswordPage";
import AuthExpiredPage from "./pages/AuthExpiredPage";
import AccountInfo from "./pages/manager_account_page_children/AccountInfo";

interface AppRouterProps {
    ColorModeContext: React.Context<ColorMode>;
  }

  type ColorMode = {
    toggleColorMode: () => void;
  }

export default function AppRouter({ ColorModeContext }: AppRouterProps ) {
    const [checkAuth, setCheckAuth] = useState<boolean>(Boolean(localStorage.getItem('token')));

    return useRoutes([
        {
            path: '/',
            element: checkAuth ? <MainPage ColorModeContext={ColorModeContext} /> : <Navigate to="/auth_expired" />,
            children: [
                { path: '', element: <MonitorPage /> },
                { path: 'user', element: <UserPage /> },
                { path: 'card', element: <CardPage /> },
                { path: 'tou', element: <TouPage /> },
                { path: 'accounting', element: <AccountingPage /> },
                { path: 'history', element: <HistoryPage /> },
                { path: 'modbus-reconciliation', element: <ModbusReconciliationPage /> },
            ]
        },
        {
            path: '/login',
            element: <LoginPage setCheckAuth={setCheckAuth} />
        },
        {
            path: '/auth_expired',
            element: <AuthExpiredPage setCheckAuth={setCheckAuth} />
        },
        {
            path: '*',
            element: <NofoundPage />,
        },
        {
            path: '/account',
            element: checkAuth ? <ManagerAccountPage /> : <Navigate to="/auth_expired" />,
            children: [
                { path: '', element: <AccountInfo />},
                { path: 'change_password', element: <ChangePasswordPage /> }
            ]
        },
    ]);
}
