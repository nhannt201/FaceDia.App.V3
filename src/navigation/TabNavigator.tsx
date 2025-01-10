import React from 'react';
import { Image, StyleSheet, } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/HomeScreen';
import FindSpaScreen from '../screens/FindSpaScreen';
import AboutScreen from '../screens/AboutScreen';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';
import { FONTS } from '../constants/typography';

const Tab = createBottomTabNavigator();

// Tạo component TabIcon riêng
const TabIcon = ({ focused, activeIcon, inactiveIcon }: {
    focused: boolean,
    activeIcon: any,
    inactiveIcon: any,
    label: string
}) => (
    <Image
        source={focused ? activeIcon : inactiveIcon}
        style={styles.tabIcon}
        resizeMode="contain"
    />
);

// Cấu hình chung cho tab screens
const TAB_SCREENS = [
    {
        name: 'Home',
        component: HomeScreen,
        label: 'Trang chủ',
        activeIcon: AppImages.tab_home_active,
        inactiveIcon: AppImages.tab_home_inactive,
    },
    {
        name: 'FindSpa',
        component: FindSpaScreen,
        label: 'Tìm Spa',
        activeIcon: AppImages.tab_find_spa_active,
        inactiveIcon: AppImages.tab_find_spa,
    },
    {
        name: 'About',
        component: AboutScreen,
        label: 'Về ứng dụng',
        activeIcon: AppImages.tab_info_active,
        inactiveIcon: AppImages.tab_info,
    },
];

const TabNavigator = () => (
    <Tab.Navigator
        screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: AppColors.primary,
            tabBarInactiveTintColor: AppColors.subText,
            tabBarStyle: styles.tabBar,
            tabBarLabelStyle: {
                fontSize: responsive.fontSize(11),
                fontFamily: FONTS.regular,
            },
            tabBarItemStyle: {
                borderRadius: 0,
                paddingVertical: 5,
            },
            // tabBarShowLabel: false,
        }}
    >
        {TAB_SCREENS.map(screen => (
            <Tab.Screen
                key={screen.name}
                name={screen.name}
                component={screen.component}
                options={{
                    tabBarLabel: screen.label,
                    tabBarIcon: ({ focused }) => (
                        <TabIcon
                            focused={focused}
                            activeIcon={screen.activeIcon}
                            inactiveIcon={screen.inactiveIcon}
                            label={screen.label}
                        />
                    ),
                }}
            />
        ))}
    </Tab.Navigator>
);

const styles = StyleSheet.create({
    tabBar: {
        paddingBottom: 5,
        height: responsive.heightPixel(64),
    },
    tabIcon: {
        width: responsive.widthPixel(24),
        height: responsive.widthPixel(24),
    },
});

export default TabNavigator; 