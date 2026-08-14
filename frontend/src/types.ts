export interface AWBRecord {
  "AWB Gốc": string;
  "AWB"?: string;
  "Trạng Thái Tra Cứu": string;
  "ORG"?: string;
  "DES"?: string;
  "Total PCS"?: string | number;
  "Total Gross W."?: string | number;
  "Total Chargeable W."?: string | number;
  "Total Vol"?: string | number;
  "Tên Hàng"?: string;
  "Thanh lý HQ"?: string;
  "Soi chiếu"?: string;
  "Số Kiện"?: string | number;
  "Gross Weight"?: string;
  "Trạng Thái Bay"?: string;
  [key: string]: any;
}