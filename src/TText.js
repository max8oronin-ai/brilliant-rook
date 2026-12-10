// <Text> z tłumaczeniem — zamiennik Text z react-native w całej aplikacji (patrz src/i18n.js).
// noTr = bez tłumaczenia (np. nazwa aplikacji, nazwy języków).
import React, { forwardRef } from 'react';
import { Text as RNText } from 'react-native';
import { trChildren } from './i18n';

const Text = forwardRef(function TText({ noTr, children, ...props }, ref) {
  return <RNText ref={ref} {...props}>{noTr ? children : trChildren(children)}</RNText>;
});

export default Text;
