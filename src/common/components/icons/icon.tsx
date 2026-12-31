import type { IconType } from 'react-icons';
import {
    HiOutlineArrowLeft,
    HiOutlineExclamationCircle,
    HiOutlineEye,
    HiOutlineEyeOff,
    HiOutlineMoon,
    HiOutlineSun,
    HiOutlineUserGroup,
} from 'react-icons/hi';

export type IconLibrary = 'hi';

interface GetIconProps {
    lib: IconLibrary;
    name: string;
}

const icons: Record<string, IconType> = {
    HiOutlineArrowLeft,
    HiOutlineExclamationCircle,
    HiOutlineEye,
    HiOutlineEyeOff,
    HiOutlineMoon,
    HiOutlineSun,
    HiOutlineUserGroup,
};

export function getIcon({ lib, name }: GetIconProps): IconType | null {
    return lib === 'hi' ? icons[name] ?? null : null;
}
