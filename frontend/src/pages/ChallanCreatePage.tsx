import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as customerService from '../services/customer.service';
import * as productService from '../services/product.service';
import * as challanService from '../services/challan.service';
import { Customer, Product } from '../types';
import { useToast } from '../context/ToastContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { IconArrowLeft, IconTrash } from '../components/icons';
import { formatCurrency } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

interface DraftItem {
  productId: string;
  name: string;
  sku: string;
  unitPrice: number;
  availableStock: number;
  quantity: number;
}

export function ChallanCreatePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [customerQuery, setCustomerQuery] = useState('');
  const debouncedCustomerQuery = useDebouncedValue(customerQuery);
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [productQuery, setProductQuery] = useState('');
  const debouncedProductQuery = useDebouncedValue(productQuery);
  const [productResults, setProductResults] = useState<Product[]>([]);

  const [items, setItems] = useState<DraftItem[]>([]);
  const [submitting, setSubmitting] = useState<'draft' | 'confirm' | null>(null);

  useEffect(() => {
    if (!debouncedCustomerQuery || selectedCustomer) {
      setCustomerResults([]);
      return;
    }
    customerService.listCustomers({ search: debouncedCustomerQuery, pageSize: 6 }).then((res) => setCustomerResults(res.data));
  }, [debouncedCustomerQuery, selectedCustomer]);

  useEffect(() => {
    if (!debouncedProductQuery) {
      setProductResults([]);
      return;
    }
    productService.listProducts({ search: debouncedProductQuery, pageSize: 6 }).then((res) => setProductResults(res.data));
  }, [debouncedProductQuery]);

  const addItem = (product: Product) => {
    setProductQuery('');
    setProductResults([]);
    setItems((prev) => {
      if (prev.some((i) => i.productId === product.id)) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unitPrice: Number(product.unitPrice),
          availableStock: product.stock,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity } : i)));
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const totalQty = items.reduce((sum, i) => sum + (i.quantity || 0), 0);
  const totalAmount = items.reduce((sum, i) => sum + (i.quantity || 0) * i.unitPrice, 0);

  const hasStockIssue = items.some((i) => i.quantity > i.availableStock);

  const validate = (): string | null => {
    if (!selectedCustomer) return 'Please select a customer';
    if (items.length === 0) return 'Add at least one product';
    if (items.some((i) => !i.quantity || i.quantity <= 0)) return 'Every item needs a quantity greater than 0';
    return null;
  };

  const handleSave = async (mode: 'draft' | 'confirm') => {
    const validationError = validate();
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }

    setSubmitting(mode);
    try {
      const created = await challanService.createChallan(
        selectedCustomer!.id,
        items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      );

      if (mode === 'draft') {
        showToast(`Challan ${created.data.challanNo} saved as draft`, 'success');
        navigate(`/challans/${created.data.id}`);
        return;
      }

      try {
        await challanService.confirmChallan(created.data.id);
        showToast(`Challan ${created.data.challanNo} confirmed and stock updated`, 'success');
      } catch (confirmErr) {
        if (confirmErr instanceof ApiRequestError) {
          showToast(`Saved as draft, but confirmation failed: ${confirmErr.message}`, 'error');
        }
      }
      navigate(`/challans/${created.data.id}`);
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/challans')} style={{ marginBottom: 8 }}>
            <IconArrowLeft /> Back to challans
          </button>
          <h1 className="page-header__title">Create Sales Challan</h1>
          <p className="page-header__subtitle">Select a customer, add products, then save as draft or confirm.</p>
        </div>
      </div>

      <div className="detail-grid">
        <div className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="field">
            <label>Customer</label>
            {selectedCustomer ? (
              <div className="flex items-center justify-between" style={{ border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '9px 12px' }}>
                <div>
                  <strong>{selectedCustomer.businessName}</strong>
                  <span className="text-muted"> &middot; {selectedCustomer.name}</span>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedCustomer(null)}>
                  Change
                </button>
              </div>
            ) : (
              <div style={{ position: 'relative' }}>
                <input
                  className="input"
                  placeholder="Search customer by name, business or mobile..."
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                />
                {customerResults.length > 0 && (
                  <div className="surface" style={{ position: 'absolute', top: 42, left: 0, right: 0, zIndex: 20, boxShadow: 'var(--shadow-md)' }}>
                    {customerResults.map((c) => (
                      <div
                        key={c.id}
                        style={{ padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid var(--color-ink-06)' }}
                        onClick={() => {
                          setSelectedCustomer(c);
                          setCustomerQuery('');
                          setCustomerResults([]);
                        }}
                      >
                        <strong>{c.businessName}</strong>
                        <div className="text-muted" style={{ fontSize: 12 }}>
                          {c.name} &middot; {c.mobile}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="field">
            <label>Add Products</label>
            <div style={{ position: 'relative' }}>
              <input
                className="input"
                placeholder="Search product by name or SKU..."
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
              />
              {productResults.length > 0 && (
                <div className="surface" style={{ position: 'absolute', top: 42, left: 0, right: 0, zIndex: 20, boxShadow: 'var(--shadow-md)' }}>
                  {productResults.map((p) => (
                    <div
                      key={p.id}
                      style={{ padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid var(--color-ink-06)', display: 'flex', justifyContent: 'space-between' }}
                      onClick={() => addItem(p)}
                    >
                      <div>
                        <strong>{p.name}</strong>
                        <div className="text-muted" style={{ fontSize: 12 }}>
                          {p.sku} &middot; Available: {p.stock}
                        </div>
                      </div>
                      <div>{formatCurrency(p.unitPrice)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Items ({items.length})
            </label>
            {items.length === 0 ? (
              <p className="text-muted" style={{ marginTop: 8 }}>
                No products added yet. Search above to add products.
              </p>
            ) : (
              <div className="table-wrap challan-items-table" style={{ marginTop: 8 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Unit Price</th>
                      <th>Available</th>
                      <th>Qty</th>
                      <th>Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.productId}>
                        <td className="cell-primary">{item.name}</td>
                        <td className="cell-muted">{item.sku}</td>
                        <td>{formatCurrency(item.unitPrice)}</td>
                        <td className={item.quantity > item.availableStock ? 'field-error' : 'cell-muted'}>
                          {item.availableStock}
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            className={`input ${item.quantity > item.availableStock ? 'has-error' : ''}`}
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.productId, Number(e.target.value))}
                          />
                        </td>
                        <td>{formatCurrency(item.unitPrice * item.quantity)}</td>
                        <td>
                          <button className="btn-icon" onClick={() => removeItem(item.productId)} aria-label="Remove item">
                            <IconTrash />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {hasStockIssue && (
              <p className="field-error mt-1">
                One or more quantities exceed available stock. You can still save as draft, but confirming will fail
                until quantities are adjusted.
              </p>
            )}
          </div>
        </div>

        <div className="surface surface-pad">
          <div className="card-header">
            <h3>Summary</h3>
          </div>
          <div className="challan-summary">
            <div className="challan-summary__row">
              <span className="text-secondary">Total Items</span>
              <span>{items.length}</span>
            </div>
            <div className="challan-summary__row">
              <span className="text-secondary">Total Quantity</span>
              <span>{totalQty}</span>
            </div>
            <div className="challan-summary__total flex justify-between">
              <span>Total Amount</span>
              <span>{formatCurrency(totalAmount)}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 24 }}>
            <button
              className="btn btn-secondary w-full"
              onClick={() => handleSave('draft')}
              disabled={submitting !== null}
            >
              {submitting === 'draft' ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              className="btn btn-primary w-full"
              onClick={() => handleSave('confirm')}
              disabled={submitting !== null}
            >
              {submitting === 'confirm' ? 'Confirming...' : 'Confirm Challan'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
