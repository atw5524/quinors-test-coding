export interface Popup {
  id: number;
  type: 'maintenance' | 'welcome' | 'notice' | 'event';
  title: string;
  content: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  priority: number;
  targetUsers: 'all' | 'new' | 'existing' | 'guest';
  design: {
    backgroundColor: string;
    buttonColor: string;
    iconType: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PopupFormData extends Omit<Popup, 'id' | 'createdAt' | 'updatedAt'> {}