import React, { createContext, useContext, useState, ReactNode } from 'react';

interface KeyboardContextType {
    openKeyboard: boolean;
    inputValue: string;
    toggleKeyboard: () => void;
    setInputValue: (value: string) => void;
}

const KeyboardContext = createContext<KeyboardContextType | undefined>(undefined);

export const useKeyboard = () => {
    const context = useContext(KeyboardContext);
    if (context === undefined) {
        throw new Error('useKeyboard must be used within a KeyboardProvider');
    }
    return context;
};

export const KeyboardProvider: React.FC<{children: ReactNode}> = ({ children }) => {
    const [openKeyboard, setOpenKeyboard] = useState(false);
    const [inputValue, setInputValue] = useState('')

    const toggleKeyboard = () => {
        setOpenKeyboard(!openKeyboard);
        setInputValue('');
    }

    return (
        <KeyboardContext.Provider value={{ openKeyboard, toggleKeyboard, inputValue, setInputValue }}>
            {children}
        </KeyboardContext.Provider>
    );
};
