import './index.css'

import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import ContentPage from '@/content/content'
import { TooltipProvider } from '@/components/ui/tooltip';

const root = document.createElement('div')
root.id = '__leetcode_ai_datastructor_container'
document.body.append(root)

createRoot(root).render(
  <StrictMode>
    <TooltipProvider>
    <ContentPage />
    </TooltipProvider>
  </StrictMode>
)
