from sqlalchemy import Column, Integer, Float, String
from database import Base


class Site(Base):
    __tablename__ = "sites"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)   # matches location in Inventory
    address = Column(String)
    city = Column(String)
    state = Column(String)
    country = Column(String, default="India")
    latitude = Column(Float)
    longitude = Column(Float)


class CustomerAddress(Base):
    __tablename__ = "customer_addresses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)   # matches customer in OutboundOrder
    address = Column(String)
    city = Column(String)
    state = Column(String)
    country = Column(String, default="India")
    latitude = Column(Float)
    longitude = Column(Float)


class SupplierAddress(Base):
    __tablename__ = "supplier_addresses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)   # matches supplier in PurchaseOrder
    address = Column(String)
    city = Column(String)
    state = Column(String)
    country = Column(String)
    latitude = Column(Float)
    longitude = Column(Float)


class Inventory(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String, index=True)
    product_name = Column(String, default="")
    location = Column(String)
    stock_qty = Column(Float)
    daily_demand = Column(Float)
    reorder_point = Column(Float)


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String, unique=True)
    supplier = Column(String)
    material = Column(String)
    status = Column(String)        # In Transit, Shipped, Pending, Delayed, Delivered
    eta = Column(String)
    original_eta = Column(String)
    risk_level = Column(String)    # Late, Low, Medium, High
    order_date = Column(String, default="")
    inbound_cost = Column(Float, default=0.0)
    delivery_site = Column(String, default="")  # Site name where goods are delivered


class OutboundOrder(Base):
    __tablename__ = "outbound_orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String, unique=True)
    customer = Column(String)
    material = Column(String)
    status = Column(String)        # Processing, Ready for Pickup, Shipped, Delivered
    dispatch_risk = Column(String) # Low, Medium, High
    expected_ship_date = Column(String, default="")
    order_date = Column(String, default="")
    outbound_cost = Column(Float, default=0.0)
    source_site = Column(String, default="")    # Site name from which goods are shipped


class Action(Base):
    __tablename__ = "actions"

    id = Column(Integer, primary_key=True, index=True)
    priority = Column(String)      # High, Medium, Low
    sku = Column(String)
    location = Column(String)
    issue = Column(String)
    impact = Column(String)
    suggested = Column(String)     # Transfer stock, Expedite, Reallocate, etc.
    status = Column(String, default="pending")  # pending, approved, overdue
    source_location = Column(String, default="")   # validator-recommended transfer source site
    notification = Column(String, default="")      # who to notify after approval
