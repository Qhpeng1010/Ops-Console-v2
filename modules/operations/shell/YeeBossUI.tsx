/**
 * Yee Boss business-page adapter.
 *
 * Business pages import this semantic adapter instead of depending directly on
 * the underlying UI library. The Ant implementation remains an internal Shell
 * detail and can be replaced without changing generated page code.
 */
export {
  Alert, App, Badge, Button, Card, DatePicker, Descriptions, Divider, Drawer, Dropdown, Empty, Form,
  Input, InputNumber, Menu, Modal, Pagination, Select, Space, Switch, Table, Tabs,
  Tooltip, Typography, Upload, ConfigProvider, theme,
} from 'antd';
export {
  ColumnHeightOutlined, DownloadOutlined, DoubleLeftOutlined, DoubleRightOutlined,
  DownOutlined, ExportOutlined, FullscreenExitOutlined, FullscreenOutlined,
  LeftOutlined, LogoutOutlined, MenuFoldOutlined, MenuOutlined, MenuUnfoldOutlined, PlusOutlined,
  MoonOutlined, ReloadOutlined, RightOutlined, SearchOutlined, SettingOutlined,
  ShopFilled, SunOutlined, UploadOutlined, UserOutlined,
  SettingFilled,
} from '@ant-design/icons';
export type {
  BadgeProps, DescriptionsProps, FormProps, MenuProps, ModalFuncProps, TableColumnsType,
  TableProps, TabsProps, ThemeConfig, UploadFile,
} from 'antd';

export { PlatformModuleDescriptions } from './PlatformModule';
