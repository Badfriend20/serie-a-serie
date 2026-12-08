import styled from 'styled-components'

export const EditorStack = styled.div`display:grid; grid-template-columns:minmax(0,1fr); gap:.85rem; min-width:0; align-content:start;`
export const EditorNote = styled.p`color:${({ theme }) => theme.muted}; margin:.15rem 0; font-size:.87rem; overflow-wrap:anywhere;`
export const EditorActions = styled.div`display:flex; flex-wrap:wrap; align-items:center; gap:.5rem;`
export const EditorHeading = styled.div`
  display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:.65rem;
  h2, h3 { margin:0; overflow-wrap:anywhere; }
`
export const EditorPanel = styled.div`
  display:grid; grid-template-columns:minmax(0,1fr); gap:.75rem; padding:1rem; min-width:0;
  border:1px solid ${({ theme }) => theme.border}; border-radius:${({ theme }) => theme.radius.md};
  background:${({ theme }) => theme.surface};
  h3 { margin:0; font-size:1rem; }
`
export const EditorField = styled.label`
  display:grid; grid-template-columns:minmax(0,1fr); gap:.35rem; min-width:0; font-size:.9rem; font-weight:650;
`
export const EditorSelect = styled.select`
  width:100%; max-width:100%; min-width:0; min-height:44px; padding:.5rem .7rem;
  border:1px solid ${({ theme }) => theme.border}; border-radius:${({ theme }) => theme.radius.md};
  color:${({ theme }) => theme.text}; background:${({ theme }) => theme.elevated};
`
export const EditorRow = styled.div`
  display:flex; align-items:center; gap:.75rem; min-width:0;
  & + & { border-top:1px solid ${({ theme }) => theme.border}; padding-top:.65rem; }
`
export const EditorRowBody = styled.div`
  flex:1; min-width:0; overflow-wrap:anywhere;
  strong { display:block; }
`
export const EditorDisclosure = styled.button`
  display:flex; flex:1; align-items:center; text-align:left; gap:.65rem; min-width:0; min-height:48px; padding:0;
  color:${({ theme }) => theme.text}; border:0; background:transparent;
  &:hover strong { color:${({ theme }) => theme.accentStrong}; }
`
export const EditorIndex = styled.span`
  flex:none; display:grid; place-items:center; width:30px; height:30px; border-radius:10px;
  background:${({ theme }) => theme.elevated}; color:${({ theme }) => theme.muted}; font-size:.8rem; font-weight:700;
`
export const EditorBadge = styled.span`
  display:inline-block; max-width:100%; padding:.15rem .5rem; margin:.15rem .3rem .15rem 0;
  border:1px solid ${({ theme }) => theme.border}; border-radius:999px;
  color:${({ theme }) => theme.muted}; font-size:.76rem; overflow-wrap:anywhere;
`
export const EditorDivider = styled.hr`border:0; border-top:1px solid ${({ theme }) => theme.border}; width:100%; margin:0;`
