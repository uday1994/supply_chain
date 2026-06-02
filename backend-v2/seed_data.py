"""
Seed the SQLite database with mock data — Nov 2025 to May 2026 range.
Includes inbound_cost on PurchaseOrders and outbound_cost on OutboundOrders.
Run once: python seed_data.py
"""
from database import engine, SessionLocal, Base
from models import Inventory, PurchaseOrder, OutboundOrder, Site, CustomerAddress, SupplierAddress

# Drop and recreate all tables to pick up schema changes
Base.metadata.drop_all(bind=engine)
Base.metadata.create_all(bind=engine)

# ── HPE Sites (warehouse / distribution centres) ─────────────────────────────
SITES = [
    {"name": "Chennai",   "address": "Plot 2, SIPCOT IT Park, Old Mahabalipuram Rd", "city": "Chennai",   "state": "Tamil Nadu",      "country": "India", "latitude": 12.8406, "longitude": 80.1534},
    {"name": "Bangalore", "address": "C1 Block, Manyata Tech Park, Nagavara",         "city": "Bengaluru", "state": "Karnataka",        "country": "India", "latitude": 13.0475, "longitude": 77.6214},
    {"name": "Mumbai",    "address": "Bldg 9, Mahape MIDC, TTC Industrial Area",      "city": "Navi Mumbai","state": "Maharashtra",      "country": "India", "latitude": 19.0960, "longitude": 73.0090},
    {"name": "Delhi",     "address": "A-12, Okhla Industrial Phase-II",               "city": "New Delhi",  "state": "Delhi",            "country": "India", "latitude": 28.5492, "longitude": 77.2697},
    {"name": "Hyderabad", "address": "Unit 5, Gachibowli IT Cluster, Nanakramguda",   "city": "Hyderabad", "state": "Telangana",         "country": "India", "latitude": 17.4400, "longitude": 78.3489},
    {"name": "Pune",      "address": "Plot 14, Hinjawadi Phase I IT Park",            "city": "Pune",      "state": "Maharashtra",       "country": "India", "latitude": 18.5912, "longitude": 73.7389},
    {"name": "Kolkata",   "address": "DN-9, Sector V, Salt Lake City",                "city": "Kolkata",   "state": "West Bengal",       "country": "India", "latitude": 22.5811, "longitude": 88.4294},
    {"name": "Noida",     "address": "Block A, Sector 62 IT Park, Noida",             "city": "Noida",     "state": "Uttar Pradesh",     "country": "India", "latitude": 28.6275, "longitude": 77.3723},
    {"name": "Ahmedabad", "address": "Unit 8, GIFT City, Gandhinagar",                "city": "Gandhinagar","state": "Gujarat",          "country": "India", "latitude": 23.1625, "longitude": 72.6745},
]

# ── Customer addresses ────────────────────────────────────────────────────────
CUSTOMER_ADDRESSES = [
    {"name": "SBI Capital Markets",     "address": "SBI Bhavan, Madame Cama Rd, Nariman Point",          "city": "Mumbai",    "state": "Maharashtra",  "country": "India", "latitude": 18.9256, "longitude": 72.8242},
    {"name": "TCS Global Data Hub",     "address": "TCS House, Raveline St, Fort",                        "city": "Mumbai",    "state": "Maharashtra",  "country": "India", "latitude": 18.9352, "longitude": 72.8348},
    {"name": "Reliance Jio DataCenter", "address": "Jio World Drive, BKC, Bandra East",                   "city": "Mumbai",    "state": "Maharashtra",  "country": "India", "latitude": 19.0645, "longitude": 72.8680},
    {"name": "ISRO Satellite Centre",   "address": "Airport Rd, Vimanapura Post",                         "city": "Bengaluru", "state": "Karnataka",    "country": "India", "latitude": 12.9620, "longitude": 77.6370},
    {"name": "Wipro Chennai SEZ",       "address": "SP Infocity, Perungudi, OMR",                         "city": "Chennai",   "state": "Tamil Nadu",   "country": "India", "latitude": 12.9578, "longitude": 80.2384},
    {"name": "HCL Technologies Noida",  "address": "Sector 126, Noida Expressway",                        "city": "Noida",     "state": "Uttar Pradesh","country": "India", "latitude": 28.5398, "longitude": 77.3232},
    {"name": "Infosys Mysuru Campus",   "address": "Electronics City, Hebbal Mysuru Rd",                  "city": "Mysuru",    "state": "Karnataka",    "country": "India", "latitude": 12.3049, "longitude": 76.6408},
    {"name": "Accenture Bengaluru DC",  "address": "3rd Floor, Prestige Shantiniketan, ITPL Main Rd",     "city": "Bengaluru", "state": "Karnataka",    "country": "India", "latitude": 12.9935, "longitude": 77.7091},
    {"name": "Cognizant Pune Delivery", "address": "Cognizant Tower, Hadapsar IT Park",                   "city": "Pune",      "state": "Maharashtra",  "country": "India", "latitude": 18.5082, "longitude": 73.9329},
    {"name": "Tech Mahindra Pune",      "address": "Unit 4 & 5, Rajiv Gandhi Infotech Park, Hinjawadi",   "city": "Pune",      "state": "Maharashtra",  "country": "India", "latitude": 18.5948, "longitude": 73.7365},
    {"name": "Mphasis Hyderabad Hub",   "address": "Salarpuria Sattva Knowledge City, HITEC City",        "city": "Hyderabad", "state": "Telangana",    "country": "India", "latitude": 17.4486, "longitude": 78.3762},
]

# ── Supplier addresses ─────────────────────────────────────────────────────────
SUPPLIER_ADDRESSES = [
    {"name": "NVIDIA Enterprise",   "address": "3rd Floor, Prestige Tech Platina, Marathahalli",      "city": "Bengaluru",   "state": "Karnataka",       "country": "India",        "latitude": 12.9568, "longitude": 77.7011},
    {"name": "AMD Global Supply",   "address": "Unit 302, Divyasree Techno Park, Gachibowli",         "city": "Hyderabad",   "state": "Telangana",        "country": "India",        "latitude": 17.4418, "longitude": 78.3488},
    {"name": "Celestica India",     "address": "SIDCO Industrial Estate, Ambattur",                   "city": "Chennai",     "state": "Tamil Nadu",       "country": "India",        "latitude": 13.1069, "longitude": 80.1558},
    {"name": "Western Digital",     "address": "Embassy Golf Links, Domlur",                          "city": "Bengaluru",   "state": "Karnataka",        "country": "India",        "latitude": 12.9598, "longitude": 77.6588},
    {"name": "SK Hynix Korea",      "address": "2091 Gyeongchung-daero, Bubal-eup, Icheon-si",        "city": "Icheon",      "state": "Gyeonggi-do",      "country": "South Korea",  "latitude": 37.2748, "longitude": 127.4343},
    {"name": "Micron Technology",   "address": "7th Floor, Cyber Gateway, HITEC City",                "city": "Hyderabad",   "state": "Telangana",        "country": "India",        "latitude": 17.4504, "longitude": 78.3795},
    {"name": "Seagate Enterprise",  "address": "Level 5, World Trade Center, Kharadi",                "city": "Pune",        "state": "Maharashtra",      "country": "India",        "latitude": 18.5530, "longitude": 73.9425},
    {"name": "Cisco Systems India", "address": "Cessna Business Park, Kadubeesanahalli",              "city": "Bengaluru",   "state": "Karnataka",        "country": "India",        "latitude": 12.9388, "longitude": 77.6942},
    {"name": "Aruba Networks APAC", "address": "1 Changi Business Park Crescent, #06-01",             "city": "Singapore",   "state": "East Region",      "country": "Singapore",    "latitude": 1.3352,  "longitude": 103.9630},
    {"name": "Mellanox / NVIDIA",   "address": "350 Oakmead Pkwy, Sunnyvale",                         "city": "Sunnyvale",   "state": "California",       "country": "United States", "latitude": 37.3752, "longitude": -122.0335},
    {"name": "Intel Direct Supply", "address": "Survey No 25, Devarabisanahalli, Outer Ring Rd",      "city": "Bengaluru",   "state": "Karnataka",        "country": "India",        "latitude": 12.9545, "longitude": 77.6964},
    {"name": "Corning Inc.",        "address": "2nd Floor, DLF Cyber City, HITEC City",               "city": "Hyderabad",   "state": "Telangana",        "country": "India",        "latitude": 17.4471, "longitude": 78.3737},
    {"name": "Delta Electronics",   "address": "Plot L-12A, SIPCOT Industrial Park, Sriperumbudur",   "city": "Chennai",     "state": "Tamil Nadu",       "country": "India",        "latitude": 12.9634, "longitude": 79.9459},
    {"name": "Broadcom Channels",   "address": "Bagmane Tech Park, CV Raman Nagar",                   "city": "Bengaluru",   "state": "Karnataka",        "country": "India",        "latitude": 12.9868, "longitude": 77.6432},
    {"name": "Jabil Circuit India", "address": "B-24, MEPZ Special Economic Zone, Tambaram",          "city": "Chennai",     "state": "Tamil Nadu",       "country": "India",        "latitude": 12.9249, "longitude": 80.0997},
    {"name": "Raritan / Vertiv",    "address": "Plot 7B, Sector 132, Noida Expressway",               "city": "Noida",       "state": "Uttar Pradesh",    "country": "India",        "latitude": 28.5067, "longitude": 77.3889},
    {"name": "Vertiv India",        "address": "Survey 14, Bhosari MIDC, Pune-Nashik Hwy",            "city": "Pune",        "state": "Maharashtra",      "country": "India",        "latitude": 18.6500, "longitude": 73.8490},
]


INVENTORY = [
    # ── CRITICAL (DOS < 5) ── red on heatmap ────────────────────────────────
    {"sku": "GPU-H100-96G", "product_name": "H100 96GB GPU Module",        "location": "Chennai",   "stock_qty": 3,    "daily_demand": 4,   "reorder_point": 30},
    {"sku": "CPU-EPYC-9654","product_name": "AMD EPYC 9654 Processor",     "location": "Bangalore", "stock_qty": 10,   "daily_demand": 5,   "reorder_point": 40},
    {"sku": "SRV-DL380",    "product_name": "ProLiant DL380 Gen11",        "location": "Mumbai",    "stock_qty": 180,  "daily_demand": 90,  "reorder_point": 300},
    {"sku": "NVMe-7TB",     "product_name": "7TB NVMe SSD U.2",            "location": "Delhi",     "stock_qty": 8,    "daily_demand": 5,   "reorder_point": 50},
    # ── LOW STOCK (DOS 5–14) ── amber on heatmap ─────────────────────────────
    {"sku": "RAM-DDR5-128", "product_name": "DDR5 128GB ECC RDIMM",        "location": "Hyderabad", "stock_qty": 60,   "daily_demand": 8,   "reorder_point": 80},
    {"sku": "SSD-3840G",    "product_name": "3.84TB SAS SSD",              "location": "Chennai",   "stock_qty": 130,  "daily_demand": 18,  "reorder_point": 150},
    {"sku": "NIC-100G",     "product_name": "100G QSFP28 NIC",             "location": "Pune",      "stock_qty": 70,   "daily_demand": 10,  "reorder_point": 100},
    {"sku": "PSU-1600W",    "product_name": "1600W Platinum PSU",          "location": "Bangalore", "stock_qty": 90,   "daily_demand": 12,  "reorder_point": 120},
    {"sku": "IB-HDR200",    "product_name": "InfiniBand HDR200 HCA",       "location": "Mumbai",    "stock_qty": 24,   "daily_demand": 4,   "reorder_point": 40},
    {"sku": "KVM-IP",       "product_name": "IP KVM Switch 32-Port",       "location": "Delhi",     "stock_qty": 55,   "daily_demand": 7,   "reorder_point": 70},
    # ── HEALTHY (DOS 15–30) ── green on heatmap ──────────────────────────────
    {"sku": "HDD-20TB",     "product_name": "20TB Enterprise HDD",         "location": "Bangalore", "stock_qty": 1800, "daily_demand": 60,  "reorder_point": 200},
    {"sku": "SW-NEX93180",  "product_name": "Nexus 93180YC-FX Switch",     "location": "Delhi",     "stock_qty": 900,  "daily_demand": 35,  "reorder_point": 150},
    {"sku": "RAM-DDR5-64",  "product_name": "DDR5 64GB ECC RDIMM",         "location": "Chennai",   "stock_qty": 1400, "daily_demand": 55,  "reorder_point": 200},
    {"sku": "SRV-DL360",    "product_name": "ProLiant DL360 Gen11",        "location": "Hyderabad", "stock_qty": 1100, "daily_demand": 45,  "reorder_point": 180},
    # ── EXCESS (DOS > 30) ── light green ──────────────────────────────────────
    {"sku": "CBL-AOC100G",  "product_name": "100G Active Optical Cable",   "location": "Pune",      "stock_qty": 5500, "daily_demand": 25,  "reorder_point": 100},
    {"sku": "SW-ARB6300",   "product_name": "Aruba 6300M Switch",          "location": "Mumbai",    "stock_qty": 4200, "daily_demand": 20,  "reorder_point": 80},
    {"sku": "RAID-E408",    "product_name": "Smart Array E408i Controller", "location": "Bangalore", "stock_qty": 3100, "daily_demand": 15,  "reorder_point": 60},
    {"sku": "HDD-20TB",     "product_name": "20TB Enterprise HDD",         "location": "Delhi",     "stock_qty": 2900, "daily_demand": 30,  "reorder_point": 120},
    {"sku": "GPU-H100-96G", "product_name": "H100 96GB GPU Module",        "location": "Pune",      "stock_qty": 720,  "daily_demand": 8,   "reorder_point": 40},
    {"sku": "NIC-100G",     "product_name": "100G QSFP28 NIC",             "location": "Hyderabad", "stock_qty": 2200, "daily_demand": 18,  "reorder_point": 80},
    # ── CRITICAL ─────────────────────────────────────────────────────────────
    {"sku": "GPU-A100-80G", "product_name": "NVIDIA A100 80GB GPU Module", "location": "Kolkata",   "stock_qty": 2,    "daily_demand": 3,   "reorder_point": 25},
    {"sku": "CPU-XEON-8480","product_name": "Intel Xeon Platinum 8480+",   "location": "Noida",     "stock_qty": 5,    "daily_demand": 4,   "reorder_point": 35},
    {"sku": "SRV-APL-M4",   "product_name": "Apollo 6500 Gen11 GPU Server","location": "Ahmedabad", "stock_qty": 80,   "daily_demand": 45,  "reorder_point": 200},
    {"sku": "NVMe-1TB",     "product_name": "1TB NVMe SSD U.2",            "location": "Kolkata",   "stock_qty": 12,   "daily_demand": 6,   "reorder_point": 60},
    # ── LOW STOCK ─────────────────────────────────────────────────────────────
    {"sku": "RAM-DDR5-32",  "product_name": "DDR5 32GB ECC RDIMM",         "location": "Chennai",   "stock_qty": 120,  "daily_demand": 15,  "reorder_point": 150},
    {"sku": "NIC-25G",      "product_name": "25G SFP28 NIC",               "location": "Bangalore", "stock_qty": 80,   "daily_demand": 12,  "reorder_point": 120},
    {"sku": "FC-HBA-32G",   "product_name": "32G Fibre Channel HBA",       "location": "Mumbai",    "stock_qty": 35,   "daily_demand": 5,   "reorder_point": 60},
    {"sku": "SSD-960G",     "product_name": "960GB SAS SSD",               "location": "Pune",      "stock_qty": 200,  "daily_demand": 28,  "reorder_point": 250},
    {"sku": "SW-CAT9500",   "product_name": "Catalyst 9500-48Y4C Switch",  "location": "Hyderabad", "stock_qty": 45,   "daily_demand": 6,   "reorder_point": 70},
    {"sku": "UPS-10K",      "product_name": "10kVA Modular UPS",           "location": "Kolkata",   "stock_qty": 15,   "daily_demand": 2,   "reorder_point": 25},
    {"sku": "MEM-NVDIMM",   "product_name": "NVDIMM-N 128GB Persistent",   "location": "Noida",     "stock_qty": 40,   "daily_demand": 6,   "reorder_point": 65},
    # ── HEALTHY ───────────────────────────────────────────────────────────────
    {"sku": "CPU-XEON-8480","product_name": "Intel Xeon Platinum 8480+",   "location": "Bangalore", "stock_qty": 450,  "daily_demand": 20,  "reorder_point": 100},
    {"sku": "GPU-A100-80G", "product_name": "NVIDIA A100 80GB GPU Module", "location": "Mumbai",    "stock_qty": 380,  "daily_demand": 15,  "reorder_point": 60},
    {"sku": "SRV-DL560",    "product_name": "ProLiant DL560 Gen11",        "location": "Delhi",     "stock_qty": 650,  "daily_demand": 30,  "reorder_point": 120},
    {"sku": "NIC-10G",      "product_name": "10G SFP+ NIC",                "location": "Chennai",   "stock_qty": 3200, "daily_demand": 120, "reorder_point": 500},
    {"sku": "SRV-DL110",    "product_name": "ProLiant DL110 Gen11",        "location": "Noida",     "stock_qty": 720,  "daily_demand": 35,  "reorder_point": 150},
    {"sku": "RAM-DDR5-32",  "product_name": "DDR5 32GB ECC RDIMM",         "location": "Hyderabad", "stock_qty": 2800, "daily_demand": 100, "reorder_point": 400},
    {"sku": "SW-NEX9336",   "product_name": "Nexus 9336C-FX2 Switch",      "location": "Bangalore", "stock_qty": 280,  "daily_demand": 12,  "reorder_point": 50},
    {"sku": "TAPE-LTO9",    "product_name": "LTO-9 Tape Drive",            "location": "Mumbai",    "stock_qty": 480,  "daily_demand": 18,  "reorder_point": 80},
    {"sku": "PDU-30A",      "product_name": "30A Intelligent PDU",         "location": "Delhi",     "stock_qty": 380,  "daily_demand": 14,  "reorder_point": 60},
    # ── EXCESS ────────────────────────────────────────────────────────────────
    {"sku": "SFP-100G",     "product_name": "100G QSFP28 Transceiver",     "location": "Bangalore", "stock_qty": 12000,"daily_demand": 150, "reorder_point": 600},
    {"sku": "NIC-10G",      "product_name": "10G SFP+ NIC",                "location": "Hyderabad", "stock_qty": 8500, "daily_demand": 120, "reorder_point": 500},
    {"sku": "RACK-42U",     "product_name": "42U Server Rack Enclosure",   "location": "Chennai",   "stock_qty": 2200, "daily_demand": 25,  "reorder_point": 80},
    {"sku": "COOL-REAR",    "product_name": "Rear Door Heat Exchanger",    "location": "Pune",      "stock_qty": 1800, "daily_demand": 18,  "reorder_point": 60},
    {"sku": "SSD-960G",     "product_name": "960GB SAS SSD",               "location": "Bangalore", "stock_qty": 6500, "daily_demand": 80,  "reorder_point": 300},
    {"sku": "PDU-30A",      "product_name": "30A Intelligent PDU",         "location": "Mumbai",    "stock_qty": 2600, "daily_demand": 20,  "reorder_point": 80},
    {"sku": "CBL-AOC100G",  "product_name": "100G Active Optical Cable",   "location": "Delhi",     "stock_qty": 9800, "daily_demand": 100, "reorder_point": 400},
    {"sku": "RAM-DDR5-64",  "product_name": "DDR5 64GB ECC RDIMM",         "location": "Noida",     "stock_qty": 5200, "daily_demand": 80,  "reorder_point": 300},
    {"sku": "FC-HBA-32G",   "product_name": "32G Fibre Channel HBA",       "location": "Ahmedabad", "stock_qty": 1800, "daily_demand": 20,  "reorder_point": 80},
    {"sku": "TAPE-LTO9",    "product_name": "LTO-9 Tape Drive",            "location": "Kolkata",   "stock_qty": 2400, "daily_demand": 22,  "reorder_point": 90},
    {"sku": "SFP-100G",     "product_name": "100G QSFP28 Transceiver",     "location": "Hyderabad", "stock_qty": 7200, "daily_demand": 120, "reorder_point": 500},
    # ── TRANSFER-SOURCE entries: healthy stock at alternate sites for critical SKUs ──
    {"sku": "CPU-EPYC-9654","product_name": "AMD EPYC 9654 Processor",     "location": "Pune",      "stock_qty": 320,  "daily_demand": 10,  "reorder_point": 40},   # source for Bangalore critical
    {"sku": "SRV-DL380",    "product_name": "ProLiant DL380 Gen11",        "location": "Delhi",     "stock_qty": 2100, "daily_demand": 90,  "reorder_point": 300},  # source for Mumbai critical
    {"sku": "NVMe-7TB",     "product_name": "7TB NVMe SSD U.2",            "location": "Hyderabad", "stock_qty": 650,  "daily_demand": 5,   "reorder_point": 50},   # source for Delhi critical
    {"sku": "SRV-APL-M4",   "product_name": "Apollo 6500 Gen11 GPU Server","location": "Chennai",   "stock_qty": 850,  "daily_demand": 45,  "reorder_point": 200},  # source for Ahmedabad critical
    {"sku": "NVMe-1TB",     "product_name": "1TB NVMe SSD U.2",            "location": "Hyderabad", "stock_qty": 520,  "daily_demand": 6,   "reorder_point": 60},   # source for Kolkata critical
]

# ── Purchase Orders: Nov 2025 → May 2026 ────────────────────────────────────
# inbound_cost = total order value in USD (unit price × qty + freight)
PURCHASE_ORDERS = [
    # ════ NOV 2025 ════
    {"po_number": "PO-20101", "supplier": "NVIDIA Enterprise",    "material": "GPU-H100-96G",  "order_date": "Nov 05 2025", "eta": "Dec 01 2025", "original_eta": "Dec 01 2025", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 875000.0,  "delivery_site": "Pune"},
    {"po_number": "PO-20102", "supplier": "AMD Global Supply",    "material": "CPU-EPYC-9654", "order_date": "Nov 08 2025", "eta": "Dec 10 2025", "original_eta": "Dec 10 2025", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 550000.0,  "delivery_site": "Bangalore"},
    {"po_number": "PO-20103", "supplier": "Celestica India",     "material": "SRV-DL380",     "order_date": "Nov 12 2025", "eta": "Dec 15 2025", "original_eta": "Dec 15 2025", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 720000.0,  "delivery_site": "Mumbai"},
    {"po_number": "PO-20104", "supplier": "Western Digital",      "material": "HDD-20TB",      "order_date": "Nov 18 2025", "eta": "Dec 20 2025", "original_eta": "Dec 20 2025", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 360000.0,  "delivery_site": "Bangalore"},
    {"po_number": "PO-20105", "supplier": "SK Hynix Korea",       "material": "RAM-DDR5-128",  "order_date": "Nov 22 2025", "eta": "Jan 05 2026", "original_eta": "Jan 05 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 270000.0,  "delivery_site": "Hyderabad"},
    # ════ DEC 2025 ════
    {"po_number": "PO-20106", "supplier": "Micron Technology",    "material": "NVMe-7TB",      "order_date": "Dec 02 2025", "eta": "Jan 08 2026", "original_eta": "Jan 08 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 280000.0,  "delivery_site": "Delhi"},
    {"po_number": "PO-20107", "supplier": "Seagate Enterprise",   "material": "SSD-3840G",     "order_date": "Dec 08 2025", "eta": "Jan 15 2026", "original_eta": "Jan 15 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 396000.0,  "delivery_site": "Chennai"},
    {"po_number": "PO-20108", "supplier": "Cisco Systems India",  "material": "SW-NEX93180",   "order_date": "Dec 12 2025", "eta": "Jan 20 2026", "original_eta": "Jan 20 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 500000.0,  "delivery_site": "Delhi"},
    {"po_number": "PO-20109", "supplier": "Aruba Networks APAC",  "material": "SW-ARB6300",    "order_date": "Dec 18 2025", "eta": "Feb 02 2026", "original_eta": "Feb 02 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 420000.0,  "delivery_site": "Mumbai"},
    {"po_number": "PO-20110", "supplier": "Mellanox / NVIDIA",    "material": "IB-HDR200",     "order_date": "Dec 22 2025", "eta": "Feb 08 2026", "original_eta": "Feb 08 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 180000.0,  "delivery_site": "Mumbai"},
    # ════ JAN 2026 ════
    {"po_number": "PO-20111", "supplier": "NVIDIA Enterprise",    "material": "GPU-A100-80G",  "order_date": "Jan 05 2026", "eta": "Feb 12 2026", "original_eta": "Feb 12 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 700000.0,  "delivery_site": "Mumbai"},
    {"po_number": "PO-20112", "supplier": "Celestica India",     "material": "SRV-DL360",     "order_date": "Jan 10 2026", "eta": "Feb 18 2026", "original_eta": "Feb 18 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 810000.0,  "delivery_site": "Hyderabad"},
    {"po_number": "PO-20113", "supplier": "SK Hynix Korea",       "material": "RAM-DDR5-64",   "order_date": "Jan 15 2026", "eta": "Mar 01 2026", "original_eta": "Mar 01 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 200000.0,  "delivery_site": "Chennai"},
    {"po_number": "PO-20114", "supplier": "Corning Inc.",         "material": "CBL-AOC100G",   "order_date": "Jan 20 2026", "eta": "Mar 05 2026", "original_eta": "Mar 05 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 125000.0,  "delivery_site": "Pune"},
    {"po_number": "PO-20115", "supplier": "Delta Electronics",    "material": "PSU-1600W",     "order_date": "Jan 25 2026", "eta": "Mar 10 2026", "original_eta": "Mar 10 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 120000.0,  "delivery_site": "Bangalore"},
    # ════ FEB 2026 ════
    {"po_number": "PO-20116", "supplier": "Broadcom Channels",    "material": "NIC-100G",      "order_date": "Feb 03 2026", "eta": "Mar 15 2026", "original_eta": "Mar 15 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 240000.0,  "delivery_site": "Pune"},
    {"po_number": "PO-20117", "supplier": "Jabil Circuit India",  "material": "RAID-E408",     "order_date": "Feb 08 2026", "eta": "Mar 20 2026", "original_eta": "Mar 20 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 300000.0,  "delivery_site": "Bangalore"},
    {"po_number": "PO-20118", "supplier": "Raritan / Vertiv",     "material": "KVM-IP",        "order_date": "Feb 12 2026", "eta": "Apr 01 2026", "original_eta": "Apr 01 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 75000.0,   "delivery_site": "Delhi"},
    {"po_number": "PO-20119", "supplier": "Celestica India",     "material": "SRV-DL380",     "order_date": "Feb 18 2026", "eta": "Apr 08 2026", "original_eta": "Apr 08 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 960000.0,  "delivery_site": "Chennai"},
    {"po_number": "PO-20120", "supplier": "Broadcom Channels",    "material": "FC-HBA-32G",    "order_date": "Feb 22 2026", "eta": "Apr 12 2026", "original_eta": "Apr 12 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 87000.0,   "delivery_site": "Mumbai"},
    # ════ MAR 2026 ════
    {"po_number": "PO-20121", "supplier": "Intel Direct Supply",  "material": "CPU-XEON-8480", "order_date": "Mar 03 2026", "eta": "Apr 18 2026", "original_eta": "Apr 18 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 330000.0,  "delivery_site": "Bangalore"},
    {"po_number": "PO-20122", "supplier": "Celestica India",      "material": "SRV-APL-M4",    "order_date": "Mar 10 2026", "eta": "Apr 25 2026", "original_eta": "Apr 25 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 900000.0,  "delivery_site": "Ahmedabad"},
    {"po_number": "PO-20123", "supplier": "Micron Technology",    "material": "NVMe-1TB",      "order_date": "Mar 15 2026", "eta": "May 01 2026", "original_eta": "May 01 2026", "status": "Delivered",     "risk_level": "Low",    "inbound_cost": 120000.0,  "delivery_site": "Kolkata"},
    {"po_number": "PO-20124", "supplier": "Mellanox / NVIDIA",    "material": "IB-HDR200",     "order_date": "Mar 20 2026", "eta": "May 10 2026", "original_eta": "May 03 2026", "status": "Delayed",       "risk_level": "High",   "inbound_cost": 210000.0,  "delivery_site": "Mumbai"},
    {"po_number": "PO-20125", "supplier": "SK Hynix Korea",       "material": "RAM-DDR5-128",  "order_date": "Mar 25 2026", "eta": "May 14 2026", "original_eta": "May 07 2026", "status": "Delayed",       "risk_level": "High",   "inbound_cost": 360000.0,  "delivery_site": "Hyderabad"},
    # ════ APR 2026 ════
    {"po_number": "PO-20126", "supplier": "NVIDIA Enterprise",    "material": "GPU-H100-96G",  "order_date": "Apr 02 2026", "eta": "May 05 2026", "original_eta": "Apr 22 2026", "status": "Delayed",       "risk_level": "High",   "inbound_cost": 1050000.0, "delivery_site": "Chennai"},
    {"po_number": "PO-20127", "supplier": "AMD Global Supply",    "material": "CPU-EPYC-9654", "order_date": "Apr 05 2026", "eta": "May 09 2026", "original_eta": "Apr 28 2026", "status": "Delayed",       "risk_level": "High",   "inbound_cost": 660000.0,  "delivery_site": "Bangalore"},
    {"po_number": "PO-20128", "supplier": "Micron Technology",    "material": "NVMe-7TB",      "order_date": "Apr 10 2026", "eta": "May 12 2026", "original_eta": "May 02 2026", "status": "Delayed",       "risk_level": "High",   "inbound_cost": 245000.0,  "delivery_site": "Delhi"},
    {"po_number": "PO-20129", "supplier": "SK Hynix Korea",       "material": "RAM-DDR5-32",   "order_date": "Apr 15 2026", "eta": "May 19 2026", "original_eta": "May 19 2026", "status": "Arriving Soon", "risk_level": "Medium", "inbound_cost": 165000.0,  "delivery_site": "Chennai"},
    {"po_number": "PO-20130", "supplier": "Seagate Enterprise",   "material": "SSD-960G",      "order_date": "Apr 18 2026", "eta": "May 21 2026", "original_eta": "May 21 2026", "status": "In Transit",    "risk_level": "Medium", "inbound_cost": 198000.0,  "delivery_site": "Pune"},
    # ════ MAY 2026 ════
    {"po_number": "PO-20131", "supplier": "Mellanox / NVIDIA",    "material": "IB-HDR200",     "order_date": "May 02 2026", "eta": "May 22 2026", "original_eta": "May 22 2026", "status": "In Transit",    "risk_level": "Medium", "inbound_cost": 150000.0,  "delivery_site": "Mumbai"},
    {"po_number": "PO-20132", "supplier": "Celestica India",     "material": "SRV-DL380",     "order_date": "May 05 2026", "eta": "May 26 2026", "original_eta": "May 26 2026", "status": "Shipped",       "risk_level": "Medium", "inbound_cost": 840000.0,  "delivery_site": "Mumbai"},
    {"po_number": "PO-20133", "supplier": "Broadcom Channels",    "material": "NIC-25G",       "order_date": "May 06 2026", "eta": "May 29 2026", "original_eta": "May 29 2026", "status": "Shipped",       "risk_level": "Medium", "inbound_cost": 108000.0,  "delivery_site": "Bangalore"},
    {"po_number": "PO-20134", "supplier": "Vertiv India",         "material": "UPS-10K",       "order_date": "May 08 2026", "eta": "Jun 03 2026", "original_eta": "Jun 03 2026", "status": "Pending",       "risk_level": "Low",    "inbound_cost": 220000.0,  "delivery_site": "Kolkata"},
    {"po_number": "PO-20135", "supplier": "Cisco Systems India",  "material": "SW-NEX93180",   "order_date": "May 10 2026", "eta": "Jun 14 2026", "original_eta": "Jun 14 2026", "status": "Ordered",       "risk_level": "Low",    "inbound_cost": 625000.0,  "delivery_site": "Delhi"},
    {"po_number": "PO-20136", "supplier": "Cisco Systems India",  "material": "SW-CAT9500",    "order_date": "May 12 2026", "eta": "Jun 22 2026", "original_eta": "Jun 22 2026", "status": "Ordered",       "risk_level": "Low",    "inbound_cost": 420000.0,  "delivery_site": "Hyderabad"},
    {"po_number": "PO-20137", "supplier": "Western Digital",      "material": "HDD-20TB",      "order_date": "May 14 2026", "eta": "Jul 05 2026", "original_eta": "Jul 05 2026", "status": "Ordered",       "risk_level": "Low",    "inbound_cost": 270000.0,  "delivery_site": "Delhi"},
]

# ── Outbound Orders: Nov 2025 → May 2026 ────────────────────────────────────
# outbound_cost = total customer order value in USD (sale price × qty + shipping)
OUTBOUND_ORDERS = [
    # ════ NOV 2025 ════
    {"order_number": "ORD-4001", "customer": "SBI Capital Markets",       "material": "GPU-H100-96G",  "order_date": "Nov 05 2025", "expected_ship_date": "Nov 20 2025", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 1050000.0, "source_site": "Pune"},
    {"order_number": "ORD-4002", "customer": "TCS Global Data Hub",       "material": "CPU-EPYC-9654", "order_date": "Nov 08 2025", "expected_ship_date": "Nov 25 2025", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 660000.0,  "source_site": "Bangalore"},
    {"order_number": "ORD-4003", "customer": "Reliance Jio DataCenter",   "material": "SRV-DL380",     "order_date": "Nov 12 2025", "expected_ship_date": "Dec 02 2025", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 960000.0,  "source_site": "Mumbai"},
    {"order_number": "ORD-4004", "customer": "ISRO Satellite Centre",     "material": "NVMe-7TB",      "order_date": "Nov 18 2025", "expected_ship_date": "Dec 05 2025", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 315000.0,  "source_site": "Delhi"},
    {"order_number": "ORD-4005", "customer": "Wipro Chennai SEZ",         "material": "RAM-DDR5-128",  "order_date": "Nov 22 2025", "expected_ship_date": "Dec 10 2025", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 360000.0,  "source_site": "Hyderabad"},
    # ════ DEC 2025 ════
    {"order_number": "ORD-4006", "customer": "HCL Technologies Noida",    "material": "SSD-3840G",     "order_date": "Dec 03 2025", "expected_ship_date": "Dec 20 2025", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 528000.0,  "source_site": "Chennai"},
    {"order_number": "ORD-4007", "customer": "Infosys Mysuru Campus",     "material": "SW-NEX93180",   "order_date": "Dec 08 2025", "expected_ship_date": "Jan 05 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 750000.0,  "source_site": "Delhi"},
    {"order_number": "ORD-4008", "customer": "Accenture Bengaluru DC",    "material": "SW-ARB6300",    "order_date": "Dec 12 2025", "expected_ship_date": "Jan 10 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 480000.0,  "source_site": "Mumbai"},
    {"order_number": "ORD-4009", "customer": "Cognizant Pune Delivery",   "material": "IB-HDR200",     "order_date": "Dec 18 2025", "expected_ship_date": "Jan 15 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 210000.0,  "source_site": "Mumbai"},
    {"order_number": "ORD-4010", "customer": "Tech Mahindra Pune",        "material": "HDD-20TB",      "order_date": "Dec 22 2025", "expected_ship_date": "Jan 20 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 216000.0,  "source_site": "Bangalore"},
    # ════ JAN 2026 ════
    {"order_number": "ORD-4011", "customer": "Mphasis Hyderabad Hub",     "material": "SRV-DL560",     "order_date": "Jan 06 2026", "expected_ship_date": "Jan 25 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 1050000.0, "source_site": "Delhi"},
    {"order_number": "ORD-4012", "customer": "SBI Capital Markets",       "material": "SRV-DL360",     "order_date": "Jan 10 2026", "expected_ship_date": "Feb 01 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 810000.0,  "source_site": "Hyderabad"},
    {"order_number": "ORD-4013", "customer": "TCS Global Data Hub",       "material": "RAM-DDR5-64",   "order_date": "Jan 15 2026", "expected_ship_date": "Feb 05 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 250000.0,  "source_site": "Chennai"},
    {"order_number": "ORD-4014", "customer": "ISRO Satellite Centre",     "material": "NIC-100G",      "order_date": "Jan 20 2026", "expected_ship_date": "Feb 10 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 200000.0,  "source_site": "Pune"},
    {"order_number": "ORD-4015", "customer": "Reliance Jio DataCenter",   "material": "PSU-1600W",     "order_date": "Jan 26 2026", "expected_ship_date": "Feb 18 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 144000.0,  "source_site": "Bangalore"},
    # ════ FEB 2026 ════
    {"order_number": "ORD-4016", "customer": "HCL Technologies Noida",    "material": "RAID-E408",     "order_date": "Feb 04 2026", "expected_ship_date": "Feb 25 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 350000.0,  "source_site": "Bangalore"},
    {"order_number": "ORD-4017", "customer": "Wipro Chennai SEZ",         "material": "KVM-IP",        "order_date": "Feb 10 2026", "expected_ship_date": "Mar 05 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 90000.0,   "source_site": "Delhi"},
    {"order_number": "ORD-4018", "customer": "Infosys Mysuru Campus",     "material": "SRV-DL380",     "order_date": "Feb 15 2026", "expected_ship_date": "Mar 12 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 1200000.0, "source_site": "Mumbai"},
    {"order_number": "ORD-4019", "customer": "Cognizant Pune Delivery",   "material": "NIC-10G",       "order_date": "Feb 20 2026", "expected_ship_date": "Mar 18 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 90000.0,   "source_site": "Chennai"},
    {"order_number": "ORD-4020", "customer": "Accenture Bengaluru DC",    "material": "SRV-DL110",     "order_date": "Feb 24 2026", "expected_ship_date": "Mar 25 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 480000.0,  "source_site": "Noida"},
    # ════ MAR 2026 ════
    {"order_number": "ORD-4021", "customer": "Tech Mahindra Pune",        "material": "MEM-NVDIMM",    "order_date": "Mar 04 2026", "expected_ship_date": "Mar 28 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 192000.0,  "source_site": "Noida"},
    {"order_number": "ORD-4022", "customer": "Mphasis Hyderabad Hub",     "material": "COOL-REAR",     "order_date": "Mar 10 2026", "expected_ship_date": "Apr 05 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 126000.0,  "source_site": "Pune"},
    {"order_number": "ORD-4023", "customer": "SBI Capital Markets",       "material": "TAPE-LTO9",     "order_date": "Mar 15 2026", "expected_ship_date": "Apr 10 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 135000.0,  "source_site": "Mumbai"},
    {"order_number": "ORD-4024", "customer": "TCS Global Data Hub",       "material": "PDU-30A",       "order_date": "Mar 20 2026", "expected_ship_date": "Apr 18 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 105000.0,  "source_site": "Delhi"},
    {"order_number": "ORD-4025", "customer": "Reliance Jio DataCenter",   "material": "SFP-100G",      "order_date": "Mar 25 2026", "expected_ship_date": "Apr 25 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 216000.0,  "source_site": "Bangalore"},
    # ════ APR 2026 ════
    {"order_number": "ORD-4026", "customer": "ISRO Satellite Centre",     "material": "SRV-DL380",     "order_date": "Apr 02 2026", "expected_ship_date": "Apr 28 2026", "status": "Delivered",        "dispatch_risk": "Low",    "outbound_cost": 840000.0,  "source_site": "Mumbai"},
    {"order_number": "ORD-4027", "customer": "HCL Technologies Noida",    "material": "SSD-3840G",     "order_date": "Apr 08 2026", "expected_ship_date": "May 06 2026", "status": "Delayed",          "dispatch_risk": "High",   "outbound_cost": 440000.0,  "source_site": "Chennai"},
    {"order_number": "ORD-4028", "customer": "Infosys Mysuru Campus",     "material": "NIC-100G",      "order_date": "Apr 12 2026", "expected_ship_date": "May 09 2026", "status": "Delayed",          "dispatch_risk": "High",   "outbound_cost": 240000.0,  "source_site": "Hyderabad"},
    {"order_number": "ORD-4029", "customer": "Wipro Chennai SEZ",         "material": "CPU-EPYC-9654", "order_date": "Apr 18 2026", "expected_ship_date": "May 13 2026", "status": "Delayed",          "dispatch_risk": "High",   "outbound_cost": 880000.0,  "source_site": "Bangalore"},
    {"order_number": "ORD-4030", "customer": "Cognizant Pune Delivery",   "material": "RAM-DDR5-128",  "order_date": "Apr 22 2026", "expected_ship_date": "May 16 2026", "status": "Ready for Pickup", "dispatch_risk": "Medium", "outbound_cost": 360000.0,  "source_site": "Hyderabad"},
    # ════ MAY 2026 ════
    {"order_number": "ORD-4031", "customer": "Accenture Bengaluru DC",    "material": "RACK-42U",      "order_date": "May 02 2026", "expected_ship_date": "May 19 2026", "status": "Ready for Pickup", "dispatch_risk": "Medium", "outbound_cost": 360000.0,  "source_site": "Chennai"},
    {"order_number": "ORD-4032", "customer": "Tech Mahindra Pune",        "material": "SW-NEX9336",    "order_date": "May 05 2026", "expected_ship_date": "May 22 2026", "status": "Packing",          "dispatch_risk": "Medium", "outbound_cost": 540000.0,  "source_site": "Bangalore"},
    {"order_number": "ORD-4033", "customer": "Mphasis Hyderabad Hub",     "material": "NIC-100G",      "order_date": "May 08 2026", "expected_ship_date": "May 25 2026", "status": "Processing",       "dispatch_risk": "Medium", "outbound_cost": 160000.0,  "source_site": "Pune"},
    {"order_number": "ORD-4034", "customer": "SBI Capital Markets",       "material": "SW-NEX93180",   "order_date": "May 10 2026", "expected_ship_date": "May 30 2026", "status": "Scheduled",        "dispatch_risk": "Low",    "outbound_cost": 500000.0,  "source_site": "Delhi"},
    {"order_number": "ORD-4035", "customer": "TCS Global Data Hub",       "material": "HDD-20TB",      "order_date": "May 12 2026", "expected_ship_date": "Jun 03 2026", "status": "Scheduled",        "dispatch_risk": "Low",    "outbound_cost": 270000.0,  "source_site": "Delhi"},
    {"order_number": "ORD-4036", "customer": "Reliance Jio DataCenter",   "material": "RAM-DDR5-64",   "order_date": "May 13 2026", "expected_ship_date": "May 16 2026", "status": "Shipped",          "dispatch_risk": "Low",    "outbound_cost": 200000.0,  "source_site": "Noida"},
    {"order_number": "ORD-4037", "customer": "ISRO Satellite Centre",     "material": "SRV-DL360",     "order_date": "May 14 2026", "expected_ship_date": "May 17 2026", "status": "Shipped",          "dispatch_risk": "Low",    "outbound_cost": 720000.0,  "source_site": "Hyderabad"},
]


def seed():
    """Unconditional seed — drops all tables, recreates schema, then loads fresh data."""
    db = SessionLocal()
    try:
        db.query(Inventory).delete()
        db.query(PurchaseOrder).delete()
        db.query(OutboundOrder).delete()
        db.query(Site).delete()
        db.query(CustomerAddress).delete()
        db.query(SupplierAddress).delete()
        db.commit()
        db.bulk_insert_mappings(Site, SITES)
        db.bulk_insert_mappings(CustomerAddress, CUSTOMER_ADDRESSES)
        db.bulk_insert_mappings(SupplierAddress, SUPPLIER_ADDRESSES)
        db.bulk_insert_mappings(Inventory, INVENTORY)
        db.bulk_insert_mappings(PurchaseOrder, PURCHASE_ORDERS)
        db.bulk_insert_mappings(OutboundOrder, OUTBOUND_ORDERS)
        db.commit()
        print(
            f"Database seeded: {len(SITES)} sites, {len(CUSTOMER_ADDRESSES)} customers, "
            f"{len(SUPPLIER_ADDRESSES)} suppliers, {len(INVENTORY)} inventory, "
            f"{len(PURCHASE_ORDERS)} POs, {len(OUTBOUND_ORDERS)} outbound orders."
        )
    finally:
        db.close()


def seed_if_empty():
    """Only seeds if the DB has no inventory rows. Safe to call on every startup."""
    db = SessionLocal()
    try:
        count = db.query(Inventory).count()
        if count == 0:
            db.close()
            seed()
        else:
            print(f"Database already has {count} inventory rows — skipping seed.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
