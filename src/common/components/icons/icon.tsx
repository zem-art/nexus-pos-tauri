import type { IconType } from 'react-icons';
import {
    HiOutlineAdjustments,
    HiOutlineArrowLeft,
    HiOutlineArrowRight,
    HiOutlineBadgeCheck,
    HiOutlineCheck,
    HiOutlineCheckCircle,
    HiOutlineClipboardCopy,
    HiOutlineClipboardList,
    HiOutlineClock,
    HiOutlineCog,
    HiOutlineExclamationCircle,
    HiOutlineEye,
    HiOutlineEyeOff,
    HiOutlineHome,
    HiOutlineKey,
    HiOutlineLockClosed,
    HiOutlineLogout,
    HiOutlineMenu,
    HiOutlineMoon,
    HiOutlineOfficeBuilding,
    HiOutlinePlus,
    HiOutlineRefresh,
    HiOutlineShieldCheck,
    HiOutlineShoppingBag,
    HiOutlineSparkles,
    HiOutlineSun,
    HiOutlineUserAdd,
    HiOutlineUserCircle,
    HiOutlineUserGroup,
    HiOutlineUsers,
    HiOutlineX,
} from 'react-icons/hi';

export type IconLibrary = 'hi';

interface GetIconProps {
    lib: IconLibrary;
    name: string;
}

const icons: Record<string, IconType> = {
    HiOutlineAdjustments,
    HiOutlineArrowLeft,
    HiOutlineArrowRight,
    HiOutlineBadgeCheck,
    HiOutlineCheck,
    HiOutlineCheckCircle,
    HiOutlineClipboardCopy,
    HiOutlineClipboardList,
    HiOutlineClock,
    HiOutlineCog,
    HiOutlineExclamationCircle,
    HiOutlineEye,
    HiOutlineEyeOff,
    HiOutlineHome,
    HiOutlineKey,
    HiOutlineLockClosed,
    HiOutlineLogout,
    HiOutlineMenu,
    HiOutlineMoon,
    HiOutlineOfficeBuilding,
    HiOutlinePlus,
    HiOutlineRefresh,
    HiOutlineShieldCheck,
    HiOutlineShoppingBag,
    HiOutlineSparkles,
    HiOutlineSun,
    HiOutlineUserAdd,
    HiOutlineUserCircle,
    HiOutlineUserGroup,
    HiOutlineUsers,
    HiOutlineX,
};

export function getIcon({ lib, name }: GetIconProps): IconType | null {
    return lib === 'hi' ? icons[name] ?? null : null;
}
