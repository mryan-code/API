import { DataTypes, Model, Sequelize } from "sequelize";
export class DataViz extends Model {
 declare id:number; declare series:string; declare label:string; declare value:number; declare sort_order:number; declare created:Date; declare deleted:number;
}
export const initDataViz=(sequelize:Sequelize)=>{
 DataViz.init({
  id:{type:DataTypes.INTEGER,autoIncrement:true,primaryKey:true},
  series:{type:DataTypes.STRING,allowNull:false},
  label:{type:DataTypes.STRING,allowNull:false},
  value:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0},
  sort_order:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0},
  created:{field:"created_at",type:DataTypes.DATE,allowNull:false,defaultValue:DataTypes.NOW},
  deleted:{type:DataTypes.SMALLINT,allowNull:false,defaultValue:0,comment:"0 == not deleted, 1 == deleted"},
 },{sequelize,name:{singular:"DataViz",plural:"DataViz"},tableName:"tbl_data_viz",timestamps:false,
 indexes:[{name:"tbl_data_viz_series_sort_order",using:"BTREE",unique:true,fields:["series","sort_order"]}]});
};
