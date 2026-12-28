'use client';

import { ProductForm } from '../_components/product-form';
import { NEW_PRODUCT } from '../_components/product-data';

export default function AddProductPage() {
  return <ProductForm start={NEW_PRODUCT} known={{ gallery: [], variants: [] }} />;
}
