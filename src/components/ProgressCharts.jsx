import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const priorityColors = { High: '#ed887b', Medium: '#e9b95d', Low: '#58b696' };

export function StatusChart({ data, total }) {
  return <div className="distribution-visual">
    <div className="distribution-pie-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={39} outerRadius={53} paddingAngle={2} stroke="none">{data.map((item)=><Cell key={item.name} fill={item.color}/>)}</Pie><Tooltip formatter={(value,name)=>[value, name]}/></PieChart></ResponsiveContainer><span className="distribution-pie-center"><b>{total}</b><small>tasks</small></span></div>
    <div className="distribution-legend">{data.map((item)=><div className="distribution-legend-row" key={item.name}><span><i style={{background:item.color}}/>{item.name}</span><b>{item.value}</b></div>)}</div>
  </div>;
}

export function CategoryChart({ data }) {
  return <div className="category-recharts"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{top:4,right:10,bottom:0,left:0}} barSize={13}><CartesianGrid horizontal={false} stroke="#edf0f5"/><XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{fontSize:8,fill:'#a1abba'}}/><YAxis type="category" dataKey="name" width={79} axisLine={false} tickLine={false} tick={{fontSize:8,fill:'#78849a'}}/><Tooltip cursor={{fill:'#f6f7fb'}} formatter={(value)=>[value,'Tasks']}/><Bar dataKey="count" radius={[0,5,5,0]}>{data.map((item)=><Cell key={item.name} fill={item.fill}/>)}</Bar></BarChart></ResponsiveContainer></div>;
}

export function PriorityChart({ data, total }) {
  return <div className="priority-chart"><div className="priority-recharts"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="count" nameKey="name" innerRadius={42} outerRadius={59} paddingAngle={2} stroke="none">{data.map((item)=><Cell key={item.name} fill={priorityColors[item.name]}/>)}</Pie><Tooltip formatter={(value,name)=>[value, name]}/></PieChart></ResponsiveContainer><span className="priority-chart-center"><strong>{total}</strong><small>tasks</small></span></div><div className="priority-legend">{data.map((item)=><div key={item.name}><span><i className={`legend-${item.name.toLowerCase()}`}/>{item.name}</span><b>{item.count}</b></div>)}</div></div>;
}
