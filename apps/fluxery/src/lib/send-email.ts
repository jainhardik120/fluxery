'use server';

import type React from 'react';

import { SES, type SendEmailCommandInput } from '@aws-sdk/client-ses';
import { render } from '@react-email/components';

import { env } from '@/lib/env';

import { config } from './aws-config';

import type { SendEmailResult, SendJsonEmailArgs } from '@fluxery/plugins/email';

export const sendSESEmailContent = async ({
  html,
  subject,
  text,
  to,
}: SendJsonEmailArgs): Promise<SendEmailResult> => {
  if ((html?.trim() ?? '') === '' && (text?.trim() ?? '') === '') {
    throw new Error('SES email requires html or text content');
  }

  const ses = new SES(config);
  const params: SendEmailCommandInput = {
    Source: env.EMAIL_SENDER_ADDRESS,
    Destination: {
      ToAddresses: to,
    },
    Message: {
      Body: {
        ...(text === undefined || text.trim() === ''
          ? {}
          : {
              Text: {
                Data: text,
              },
            }),
        ...(html === undefined || html.trim() === ''
          ? {}
          : {
              Html: {
                Data: html,
              },
            }),
      },
      Subject: {
        Data: subject,
      },
    },
  };

  const response = await ses.sendEmail(params);
  const messageId = response.MessageId;
  if (messageId === undefined || messageId === '') {
    throw new Error('SES did not return a message id');
  }

  return { messageId };
};

export const sendSESEmail = async (
  to: string[],
  subject: string,
  emailBody: React.ReactElement,
) => {
  const emailHtml = await render(emailBody);
  const emailText = await render(emailBody, {
    plainText: true,
  });
  await sendSESEmailContent({
    to,
    subject,
    html: emailHtml,
    text: emailText,
  });
};
